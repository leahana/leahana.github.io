import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildGraph } from './data.mjs'

const code = ['layout.js', 'force.js']
  .map(file => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\n')
function simulation(data) {
  return runInNewContext(code + '\nforceLayout', {
    Math, Path2D: class {},
    document: { querySelector: () => ({ textContent: JSON.stringify(data) }) },
  })
}
const { posts, links } = buildGraph(Array.from({length: 18}, (_, i) => ({
  title: '文章 ' + i, url: '/2026/01/01/tech/' + (i < 9 ? 'backend' : 'tools') + '/' + i + '/',
  tags: ['topic-' + i%3, 'unique-' + i],
})))
const forceLayout = simulation({ posts, links })
const wide = { x: 70, y: 48, w: 1000, h: 620 }
const narrow = { x: 9, y: 44, w: 335, h: 519 }
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)

function settle(scene) {
  let count = 0
  while (scene.tick()) assert.ok(++count < 130, 'simulation should cool down')
  assert.equal(scene.tick(), false)
}
function checkGeometry(scene, {x,y,w,h}) {
  for (const [i,a] of scene.nodes.entries()) {
    assert.ok(a.x >= x+a.r && a.x <= x+w-a.r && a.y >= y+a.r && a.y <= y+h-a.r)
    for (const b of scene.nodes.slice(0,i)) {
      assert.ok(distance(a,b) >= a.r+b.r, a.title + ' overlaps ' + b.title)
    }
  }
}

test('shared tags cross categories, dragging holds one node and attracts its neighbors', () => {
  const scene = forceLayout(posts, wide)
  settle(scene)
  assert.equal(scene.tags.length, 3)
  const tag = scene.tags[0]
  const neighbors = scene.articles.filter(n => tag.ids.includes(n.post.id))
  assert.equal(new Set(neighbors.map(n => n.group)).size, 2)
  const x = tag.x > wide.x + wide.w/2 ? 130 : 1000
  const y = tag.y > wide.y + wide.h/2 ? 100 : 600
  Object.assign(tag, {x,y})
  const sum = () => neighbors.reduce((s,n) => s + distance(n,tag), 0)
  const before = sum()
  for (let i=0; i<20; i++) assert.ok(scene.tick(tag))
  assert.equal(tag.x, x)
  assert.equal(tag.y, y)
  assert.ok(sum() < before)
  settle(scene)
  checkGeometry(scene, wide)
})

test('filtered views retain single-use tags, respond to spacing, and can reheat', () => {
  const subset = posts.filter(p => p.tags.includes('topic-1'))
  const scene = forceLayout(subset, narrow, 'topic-1')
  assert.equal(scene.hubs[0].title, 'topic-1')
  assert.equal(scene.tags.length, subset.length)
  const length = () => scene.edges.reduce((s,[a,b]) => s + distance(a,b), 0)
  scene.setSpacing(.65)
  settle(scene)
  const compact = length()
  scene.setSpacing(1.6)
  settle(scene)
  assert.ok(length() > compact)
  checkGeometry(scene, narrow)
  scene.reheat()
  assert.ok(scene.tick())
})

const index = new URL('../../public/search-index.json', import.meta.url)
test('local posts settle inside desktop and phone bounds without overlap', { skip: !existsSync(index) }, () => {
  const data = buildGraph(JSON.parse(readFileSync(index, 'utf8')))
  const create = simulation(data)
  for (const area of [wide,narrow]) {
    const scene = create(data.posts, area)
    assert.equal(scene.articles.length, data.posts.length)
    settle(scene)
    checkGeometry(scene, area)
  }
})
