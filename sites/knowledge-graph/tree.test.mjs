import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const counts = { ai:18, backend:29, tools:15, patterns:13, gaming:2, mindset:1 }
const posts = Object.entries(counts).flatMap(([group,count]) =>
  Array.from({length:count}, (_,i) => ({ group, title:group+i, tags:i===3?['shared']:[] }))
).map((p,id) => ({ ...p, id }))
const tree = runInNewContext(readFileSync(new URL('tree.js', import.meta.url), 'utf8')+'\ntreeLayout', {
  groups:Object.fromEntries(Object.keys(counts).map(key => [key,{title:key}])),
  clamp:(v,min,max) => Math.min(max,Math.max(min,v)),
})
const desktop = { x:214, y:70, w:1010, h:550 }
const phone = { x:10, y:104, w:315, h:450 }
const state = () => ({ folded:new Set(), pages:new Map() })
const branch = (scene,key) => scene.hubs.find(h => h.key===key)
const ids = (scene,key) => Array.from(scene.articles.filter(n => n.group===key), n => n.post.id)

test('landscape trees keep categories, pagers and article leaves inside the available height', () => {
  for (const [w,h] of [[690,256],[320,280],[700,184],[530,250]]) {
    const scene = tree(posts,{x:16,y:80,w,h},null,state())
    for (const node of scene.nodes) {
      const bottom = node.pages>1 ? 40*node.density : node.r
      assert.ok(node.y-node.r>=80 && node.y+bottom<=80+h, node.title)
    }
  }
})

test('folding hides only the branch leaves and expanding restores the original page', () => {
  const options = state()
  options.pages.set('backend',1)
  const before = tree(posts,desktop,null,options)
  options.folded.add('backend')
  const folded = tree(posts,desktop,null,options)
  assert.ok(branch(folded,'backend').collapsed)
  assert.equal(branch(folded,'backend').ids.length,counts.backend)
  assert.deepEqual(ids(folded,'backend'),[])
  assert.ok(ids(folded,'ai').length)
  options.folded = new Set(Object.keys(counts))
  const closed = tree(posts,desktop,null,options)
  assert.equal(closed.articles.length,0)
  assert.equal(closed.edges.length,closed.hubs.length)
  options.folded.clear()
  assert.deepEqual(ids(tree(posts,desktop,null,options),'backend'),ids(before,'backend'))
})

test('paging each branch visits every article exactly once in index order on both screens', () => {
  for (const area of [desktop,phone]) {
    const options = state()
    const start = tree(posts,area,null,options)
    assert.ok(branch(start,'backend').pages > 1)
    for (const {key,pages} of start.hubs) {
      const seen = []
      for (let page=0; page<pages; page++) {
        options.pages.set(key,page)
        const scene = tree(posts,area,null,options)
        assert.equal(branch(scene,key).page,page)
        seen.push(...ids(scene,key))
      }
      assert.deepEqual(seen,posts.filter(p => p.group===key).map(p => p.id))
    }
  }
})

test('a tag filter removes empty branches and clamps stale page numbers', () => {
  const filtered = posts.filter(p => p.tags.includes('shared'))
  const options = state()
  options.pages.set('backend',99)
  const scene = tree(filtered,phone,'shared',options)
  assert.equal(scene.root.title,'shared')
  assert.deepEqual(Array.from(scene.root.ids),filtered.map(p => p.id))
  assert.equal(scene.hubs.length,filtered.length)
  for (const p of filtered) assert.deepEqual(ids(scene,p.group),[p.id])
  assert.equal(branch(scene,'backend').page,0)
  assert.equal(tree([],phone,'unknown',options).hubs.length,0)
})

test('selection reveals the target page without changing other branches or saved state', () => {
  const options = state()
  options.pages.set('ai',1)
  const last = posts.filter(p => p.group==='backend').at(-1)
  const scene = tree(posts,phone,null,options,last.id)
  const hub = branch(scene,'backend')
  assert.equal(hub.page,hub.pages-1)
  assert.ok(ids(scene,'backend').includes(last.id))
  assert.equal(branch(scene,'ai').page,1)
  assert.equal(options.pages.has('backend'),false)
})
