const themeKey='mamimi:graph-theme'
const systemDark=matchMedia('(prefers-color-scheme: dark)')
const themePicker=$('#themePicker')
const themeItems=$('#themeItems')
const themeButton=$('#themeButton')
const readPreference=key=>{ try { return localStorage.getItem(key) } catch { return null } }
const isPreset=id=>id==='auto' || Object.hasOwn(presets,id)
const fallbackPreset=isPreset(defaultPreset)?defaultPreset:'auto'
let choice=readPreference(themeKey)
let palette

function blogPreset() {
  const preference=readPreference('user-color-scheme')
  const dark=preference==='dark' || (preference!=='light' && systemDark.matches)
  const id=dark?blogPresets.dark:blogPresets.light
  return Object.hasOwn(presets,id)?id:(dark?'dusk':'day')
}
function setTheme(id) {
  choice=isPreset(id)?id:fallbackPreset
  const current=choice==='auto'?blogPreset():choice
  const {tokens,scheme,name}=presets[current]
  const root=document.documentElement
  root.dataset.theme=current
  root.style.colorScheme=scheme
  // Presets inherit daylight so new themes can override individual values.
  palette={...daylight,...tokens}
  for (const key of Object.keys(daylight)) root.style.setProperty('--'+key,palette[key])
  themeButton.title='切换主题 · '+(choice==='auto'?'跟随主站 · ':'')+name
  for (const b of themeItems.children) b.setAttribute('aria-pressed',b.dataset.id===choice)
  if (scene) redraw()
}
function toggleThemes(open, restore=false) {
  themeItems.hidden=!open
  themeButton.setAttribute('aria-expanded',open)
  if (restore) themeButton.focus({preventScroll:true})
}
function initThemes() {
  const items=[['auto',{name:'跟随主站'}],...Object.entries(presets)]
  for (const [id,spec] of items) {
    const b=button(spec.name,()=>{
      try { localStorage.setItem(themeKey,id) } catch { /* Local files may disallow storage. */ }
      setTheme(id)
      toggleThemes(false,true)
    })
    b.dataset.id=id
    const swatch=el('i')
    if (spec.tokens) {
      const t={...daylight,...spec.tokens}
      swatch.style.background='linear-gradient(135deg,'+t.bg+' 50%,'+t.accent+' 50%)'
    }
    b.prepend(swatch)
    b.append(icon('check'))
    themeItems.append(b)
  }
  setTheme(choice)
  themeButton.onclick=()=>toggleThemes(themeItems.hidden)
  document.addEventListener('pointerdown',e=>{
    if (!themePicker.contains(e.target)) toggleThemes(false)
  })
  themePicker.addEventListener('focusout',e=>{
    if (!themePicker.contains(e.relatedTarget)) toggleThemes(false)
  })
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !themeItems.hidden) {
      e.preventDefault()
      e.stopImmediatePropagation()
      toggleThemes(false,true)
    }
  },true)
  systemDark.addEventListener('change',()=>{ if (choice==='auto') setTheme(choice) })
  window.addEventListener('storage',e=>{
    if (e.key===themeKey || e.key===null) setTheme(e.newValue)
    if (choice==='auto' && e.key==='user-color-scheme') setTheme(choice)
  })
  window.addEventListener('pageshow',e=>{ if (e.persisted) setTheme(readPreference(themeKey)) })
}
