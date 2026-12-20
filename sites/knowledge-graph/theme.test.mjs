import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const [themes, picker] = ['themes.js', 'theme-picker.js']
  .map(file => readFileSync(new URL(file, import.meta.url), 'utf8'))
const blog = 'user-color-scheme'
const graph = 'mamimi:graph-theme'

// Exercise the real menu actions and listeners with a minimal browser surface.
function load(storage = new Map(), dark = false, extend = '') {
  const element = () => ({
    dataset: {}, children: [], style: { setProperty(key, value) { this[key] = value } },
    append(child) { this.children.push(child) },
    setAttribute(key, value) { this[key] = String(value) },
    addEventListener() {}, prepend() {}, focus() {},
  })
  const root = element(), menu = element(), system = new EventTarget(), window = new EventTarget()
  system.matches = dark
  const scripts = [themes, extend, picker,
    'initThemes(); ({presets, defaultPreset, blogPresets, get colors(){return palette}})']
  const api = runInNewContext(scripts.join('\n'), {
    $: id => id === '#themeItems' ? menu : element(),
    document: { ...element(), documentElement: root }, window,
    matchMedia: () => system, scene: null, el: element, icon: element,
    button: (text, onclick) => ({ ...element(), onclick }),
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  })
  return {
    root, api, system,
    choose: id => menu.children.find(b => b.dataset.id === id).onclick(),
    selected: () => menu.children.filter(b => b['aria-pressed'] === 'true').map(b => b.dataset.id),
    change(key, newValue) {
      storage.set(key, newValue)
      window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }))
    },
  }
}

test('auto follows system changes unless Kratos specifies a mode', () => {
  const ui = load(new Map([[graph, 'auto']]))
  assert.deepEqual(ui.selected(), ['auto'])
  assert.equal(ui.root.dataset.theme, ui.api.blogPresets.light)
  ui.system.matches = true
  ui.system.dispatchEvent(new Event('change'))
  assert.equal(ui.root.dataset.theme, ui.api.blogPresets.dark)
  ui.change(blog, 'light')
  assert.equal(ui.root.dataset.theme, ui.api.blogPresets.light)
})

test('new presets appear in the menu and can replace the light theme in auto mode', () => {
  const ui = load(new Map([[graph, 'auto']]), false, `
    presets.forest = { name:'松林', scheme:'light', tokens:{ backend:'#217f68' } }
    blogPresets.light = 'forest'
  `)
  assert.equal(ui.root.dataset.theme, 'forest')
  assert.equal(ui.api.colors.backend, '#217f68')
  assert.equal(ui.root.style['--backend'], '#217f68')
  assert.equal(ui.api.colors.ai, ui.api.presets.day.tokens.ai)
  ui.change(blog, 'dark')
  assert.equal(ui.root.dataset.theme, ui.api.blogPresets.dark)
  ui.choose('forest')
  assert.deepEqual(ui.selected(), ['forest'])
  assert.equal(ui.root.dataset.theme, 'forest')
})

test('manual selection persists separately from Kratos until auto is selected', () => {
  const storage = new Map([[blog, 'light']])
  const ui = load(storage)
  ui.choose('stars')
  assert.equal(storage.get(graph), 'stars')
  assert.equal(storage.get(blog), 'light')
  ui.change(blog, 'dark')
  assert.equal(ui.root.dataset.theme, 'stars')
  const fresh = load(storage)
  assert.deepEqual(fresh.selected(), ['stars'])
  fresh.choose('auto')
  assert.equal(fresh.root.dataset.theme, fresh.api.blogPresets.dark)
  assert.equal(storage.get(graph), 'auto')
})

test('invalid or unavailable storage uses the configured default', () => {
  const ui = load(new Map([[graph, 'constructor'], [blog, 'invalid']]), true)
  const { defaultPreset, blogPresets } = ui.api
  assert.deepEqual(ui.selected(), [defaultPreset])
  assert.equal(ui.root.dataset.theme, defaultPreset === 'auto' ? blogPresets.dark : defaultPreset)
  const blocked = load(null)
  assert.equal(blocked.root.dataset.theme, defaultPreset === 'auto' ? blogPresets.light : defaultPreset)
  blocked.choose('stars')
  assert.equal(blocked.root.dataset.theme, 'stars')
})

test('each preset supplies usable canvas colors and matching CSS tokens', () => {
  const { api, root, choose } = load()
  for (const [id, preset] of Object.entries(api.presets)) {
    choose(id)
    assert.equal(root.style.colorScheme, preset.scheme)
    for (const key of ['bodyFont', 'titleFont', 'bg', 'ink', 'accent', 'panel', 'nav', 'sheet',
      'label', 'labelSoft', 'halo', 'hub', 'nodeEdge', 'nodeShine']) {
      assert.ok(api.colors[key], id + '.' + key)
    }
    for (const [key, value] of Object.entries(api.colors)) {
      assert.equal(value, preset.tokens[key] ?? api.presets.day.tokens[key], id + '.' + key)
      assert.equal(root.style['--' + key], value, id + '.' + key)
    }
    for (const key of ['ai', 'backend', 'tools', 'patterns', 'gaming', 'mindset', 'other', 'tag']) {
      assert.match(api.colors[key], /^#[\da-f]{6}$/i)
    }
    for (const key of ['hubFade', 'aura', 'glow']) assert.match(api.colors[key], /^[\da-f]{2}$/i)
    for (const key of ['edgeAlpha', 'twigAlpha', 'inactive']) assert.ok(api.colors[key] > 0 && api.colors[key] <= 1)
  }
})
