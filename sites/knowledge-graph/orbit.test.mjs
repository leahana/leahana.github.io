import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildGraph } from './data.mjs'

const source = readFileSync(new URL('orbit.js', import.meta.url), 'utf8')
const counts = { ai:18, backend:29, tools:15, patterns:13, gaming:2, mindset:1 }
const rows = Object.entries(counts).flatMap(([key,count]) =>
  Array.from({length:count}, (_,i)=>({
    title:key+i, url:'/2026/12/20/'+key+'/'+i+'/',
    categories:[[key==='patterns'?'设计模式':key]],
    tags:[['common'],[key],['topic'+i],['unique'+key+i]]
  })))
const sample = buildGraph(rows)
const desktop = {x:236,y:27,w:980,h:536}
const phone = {x:12,y:65,w:286,h:502}

function load({posts,links}) {
  const adjacent = posts.map(()=>new Set())
  for (const {source,target} of links) {
    adjacent[source].add(target)
    adjacent[target].add(source)
  }
  return runInNewContext(source+'\norbitLayout', {
    adjacent,
    groups:Object.fromEntries([...Object.keys(counts),'other'].map(key=>[key,{title:key, icon:'M1 1'}])),
    clamp:(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),
    Path2D:class { constructor(path) { this.path=path } }
  })
}

function checkGeometry(scene, area) {
  const {cx,cy,rx,ry,rings} = scene.orbit
  const {nodes} = scene
  assert.equal(cx,area.x+area.w/2)
  assert.equal(cy,area.y+area.h/2)
  const minor = Math.min(rx,ry)
  nodes.forEach((node,i)=>{
    const radius = Math.hypot((node.x-cx)/rx,(node.y-cy)/ry)
    const track = rings.findIndex(r=>Math.abs(r-radius)<1e-10)
    if (node.kind==='hub') assert.equal(track,0)
    else if (node.kind==='tag') assert.equal(track,rings.length-1)
    else assert.ok(track>0 && track<rings.length-1)
    assert.ok(radius*minor-node.r > .17*minor, 'space for the center emblem')
    assert.ok(radius*rx+node.r <= area.w/2 && radius*ry+node.r <= area.h/2)
    for (let j=0; j<i; j++) {
      const other = nodes[j]
      // A full turn aligns each pair's separation with the minor axis once
      // per half turn. Its exact minimum needs no sampling or animation timer.
      const gap = minor*Math.hypot((node.x-other.x)/rx,(node.y-other.y)/ry)
      assert.ok(gap>node.r+other.r, node.title+' overlaps '+other.title)
    }
  })
}

test('all 78 articles fit separate tracks in both orientations, including during rotation', ()=>{
  const create = load(sample)
  for (const area of [desktop,phone]) {
    const scene = create(sample.posts,area)
    assert.equal(scene.articles.length,78)
    assert.equal(scene.hubs.length,6)
    assert.ok(scene.tags.length>0 && scene.tags.length<=14)
    assert.equal(new Set(scene.articles.map(n=>n.post.id)).size,78)
    for (const [src,dst] of scene.edges) {
      if (src.kind==='hub') {
        assert.equal(dst.kind,'post')
        assert.equal(src.key,dst.post.group)
        assert.ok(src.ids.includes(dst.post.id))
      } else {
        assert.equal(src.kind,'post')
        assert.equal(dst.kind,'tag')
        assert.ok(src.post.tags.includes(dst.title))
        assert.ok(dst.ids.includes(src.post.id))
      }
    }
    assert.equal(scene.edges.length,78+scene.tags.reduce((count,t)=>count+t.ids.length,0))
    checkGeometry(scene,area)
  }
})

test('absolute rotations update existing nodes and restore the original coordinates', ()=>{
  const scene = load(sample)(sample.posts,desktop)
  const {cx,cy,rx,ry} = scene.orbit
  const initial = scene.nodes.map(node=>({node,x:node.x,y:node.y}))
  for (const angle of [1.67,-2.6,Math.PI/2,Math.PI/2]) scene.rotate(angle)
  for (const {node,x,y} of initial) {
    assert.ok(Math.abs((node.x-cx)/rx + (y-cy)/ry)<1e-10)
    assert.ok(Math.abs((node.y-cy)/ry - (x-cx)/rx)<1e-10)
  }
  scene.rotate(0)
  initial.forEach(({node,x,y},i)=>{
    assert.equal(scene.nodes[i],node)
    assert.equal(node.x,x)
    assert.equal(node.y,y)
  })
})

test('topic, tag, singleton and empty views only use visible articles', ()=>{
  const create = load(sample)
  for (const key of Object.keys(counts)) {
    const visible = sample.posts.filter(p=>p.group===key)
    const scene = create(visible,phone)
    assert.equal(scene.hubs.length,1)
    assert.equal(scene.hubs[0].key,key)
    assert.equal(scene.articles.length,counts[key])
    for (const tag of scene.tags) {
      assert.ok(tag.ids.length>1)
      assert.deepEqual(Array.from(tag.ids),visible.filter(p=>p.tags.includes(tag.title)).map(p=>p.id))
    }
    checkGeometry(scene,phone)
  }
  const matches = sample.posts.filter(p=>p.tags.includes('topic0'))
  const scene = create(matches,phone,'topic0')
  assert.equal(scene.hubs[0].key,'tag')
  assert.equal(scene.hubs[0].title,'topic0')
  assert.equal(scene.articles.length,matches.length)
  assert.ok(!scene.tags.some(t=>t.title==='topic0'))
  checkGeometry(scene,phone)
  assert.equal(create([],phone,'unknown').nodes.length,0)
})

const index = new URL('../../public/search-index.json',import.meta.url)
test('current Hexo index has no overlaps at phone or desktop size', {skip:!existsSync(index)}, ()=>{
  const data = buildGraph(JSON.parse(readFileSync(index,'utf8')))
  const create = load(data)
  for (const area of [phone,desktop]) {
    const scene = create(data.posts,area)
    assert.equal(scene.articles.length,data.posts.length)
    checkGeometry(scene,area)
  }
})

test('dense topics and a newly added category still fit the available space', ()=>{
  const added = Array.from({length:200},(_,i)=>({
    title:'post '+i, url:'/2026/12/21/article/'+i+'/',
    categories:[[i===0?'new':'backend']], tags:[['topic'+i%4]]
  }))
  const data = buildGraph([...rows,...added])
  const scene = load(data)(data.posts,phone)
  assert.equal(scene.articles.length,rows.length+added.length)
  assert.equal(scene.hubs.find(h=>h.key==='other').ids.length,1)
  checkGeometry(scene,phone)
})
