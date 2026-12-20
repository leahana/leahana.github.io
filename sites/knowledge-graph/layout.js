const { posts, links } = JSON.parse(document.querySelector('#data').textContent)
const groups = {
  ai:       { title:'AI 技术', wide:[.23,.28], tall:[.29,.17], icon:'M11 3 Q12 11 20 12 Q12 13 11 21 Q10 13 2 12 Q10 11 11 3Z M19 2v6 M16 5h6 M5 17v4 M3 19h4' },
  backend:  { title:'后端开发', wide:[.63,.56], tall:[.34,.59], icon:'M4 6 A8 3.5 0 1 0 20 6 A8 3.5 0 1 0 4 6 M4 6v12 a8 3.5 0 0 0 16 0V6 M4 12a8 3.5 0 0 0 16 0' },
  tools:    { title:'开发工具', wide:[.21,.756], tall:[.75,.37], icon:'M20.7 6.6a6.2 6.2 0 0 1-7.8 7.9L6.5 21a2.5 2.5 0 0 1-3.6-3.5l6.6-6.4a6.2 6.2 0 0 1 7.9-7.8l-4.1 4.1 3.3 3.3Z' },
  patterns: { title:'设计模式', wide:[.85,.24], tall:[.71,.84], icon:'M2 7l10-5 10 5-10 5Z M2 12l10 5 10-5 M2 17l10 5 10-5' },
  gaming:   { title:'游戏研究', wide:[.898,.79], tall:[.16,.874], icon:'M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6Z M6 11.5h5 M8.5 9v5 M15 12.8h.1 M18 10.2h.1' },
  mindset:  { title:'思考随笔', wide:[.51,.119], tall:[.81,.086], icon:'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4Z M9.5 20h5 M11 22h2 M10 7q.5-1 2-1.5' },
  other:    { title:'其他', wide:[.42,.88], tall:[.87,.6], icon:'M3 5h7l3 3h8v11H3Z' }
}
const allTags = new Map()
const adjacent = posts.map(() => new Map())
for (const p of posts) {
  for (const tag of p.tags) {
    if (!allTags.has(tag)) allTags.set(tag, [])
    allTags.get(tag).push(p.id)
  }
}
for (const {source, target, shared} of links) {
  adjacent[source].set(target, shared)
  adjacent[target].set(source, shared)
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))

// Keep the six subjects in stable locations, even across reloads and window sizes.
// Distribute articles in each region, then relax collisions with their tag satellites.
function layout(visible, area, tagFilter) {
  const {x, y, w, h} = area
  const single = !!tagFilter || visible.length < posts.length
  const portrait = w/h < 1.03
  const scale = clamp(Math.sqrt(w*h / 660000), .58, 1.4)
  const hubs = [], articles = [], tags = [], edges = []
  const perTag = new Map()
  const buckets = tagFilter ? [['tag',visible]] : Object.keys(groups).map(key =>
    [key, visible.filter(post => post.group === key)]).filter(([,list]) => list.length)
  const center = (x0,y0) => ({x:x+x0*w, y:y+y0*h})
  const tau = 2 * Math.PI
  const pad = Math.min(26, 20*scale)
  const step = single ? Math.min(155, Math.sqrt(w*h/(visible.length+1))*.58) : 66*scale
  for (const [key, members] of buckets) {
    const meta = groups[key]
    const origin = single ? center(.5,.49) : center(...(portrait ? meta.tall : meta.wide))
    const r = (single ? 29 : 17 + Math.sqrt(members.length)*1.9) * clamp(scale,.78,1.18)
    const hub = {
      ...origin, kind:'hub', key, r, fixed:true, ids:members.map(p=>p.id), title:tagFilter || meta.title,
      group:key, path:new Path2D(meta?.icon || 'M3 3h9l10 10-9 9L3 12Z M8 7.8h.3')
    }
    hubs.push(hub)
    // Keep immediately related articles in neighboring sectors.
    const mainTag = p => p.tags.reduce((best,t) => !best ||
      allTags.get(t).length > allTags.get(best).length ? t : best, '')
    const sorted = members.slice().sort((a,b) => mainTag(a).localeCompare(mainTag(b)) || a.id-b.id)
    sorted.forEach((p, index) => {
      const frac = (index+.35)/members.length
      const ring = (index*0.61803399) % 1
      const angle = key === 'mindset' && !single ? (portrait ? 3.4 : -.28) : frac*tau + .43
      let radius = step * (.66 + .55*Math.sqrt(members.length)*Math.sqrt(ring+.08))
      if (!single && key==='mindset') radius=step*1.26
      if (single) radius = (members.length < 8 ? .30 : .13 + .29*Math.sqrt(ring)) * Math.min(w,h*1.42)
      const node = {
        x:origin.x + Math.cos(angle)*radius*(single ? Math.max(.75,w/Math.min(w,h*1.42)) : 1.12),
        y:origin.y + Math.sin(angle)*radius*(single ? h/Math.min(w,h*1.42) : .88),
        kind:'post', post:p, title:p.title, group:p.group,
        r:(4.6 + Math.sqrt(adjacent[p.id].size)*.91) * clamp(scale,.8,1.22) * (single ? 1.15 : 1)
      }
      articles.push(node)
      edges.push([hub,node])
      for (const tag of p.tags) {
        if (tag === tagFilter) continue
        if (!perTag.has(tag)) perTag.set(tag, [])
        perTag.get(tag).push(node)
      }
    })
  }

  // A short-range repulsion pass keeps thin links legible without a running physics loop.
  function repel(nodes, iterations, spacing) {
    for (const a of nodes) { a.ox = a.x; a.oy = a.y }
    for (let i=0; i<iterations; i++) {
      for (let j=0; j<nodes.length; j++) {
        const a = nodes[j]
        if (a.fixed) continue
        a.x += (a.ox-a.x)*.05
        a.y += (a.oy-a.y)*.05
        for (let k=0; k<j; k++) {
          const b = nodes[k]
          const min = a.r + b.r + (b.kind === 'hub' ? Math.max(33,spacing*.86) : spacing)
          const dx = a.x-b.x || .01
          if (Math.abs(dx) >= min) continue
          const dy = a.y-b.y || .01
          if (Math.abs(dy) >= min) continue
          const d = Math.hypot(dx,dy)
          if (d >= min) continue
          const push = (min/d-1) * (b.fixed ? .95 : .49)
          a.x += dx*push
          a.y += dy*push
          if (!b.fixed) { b.x -= dx*push; b.y -= dy*push }
        }
        const rim = pad * (a.kind==='post' ? 1.6 : .7)
        a.x = clamp(a.x,x+rim,x+w-rim)
        a.y = clamp(a.y,y+rim,y+h-rim)
      }
    }
  }
  repel([...hubs,...articles], 48, Math.max(step*.65,18))
  for (const n of articles) n.fixed = true
  for (const [label, owners] of perTag) {
    const n = owners.length
    const counts = new Map()
    for (const a of owners) counts.set(a.group, (counts.get(a.group)||0)+1)
    const group = [...counts].sort((a,b)=>b[1]-a[1])[0][0]
    const idx = tags.length
    const angle = idx * 2.399963
    const radius = n===1 ? (28 + 25*((idx*.37)%1))*scale*(single ? 1.48 : 1) : 19*scale
    const tag = {
      kind:'tag', title:label, group, ids:owners.map(a=>a.post.id),
      r:(n===1 ? 2.35 : 3.2+Math.sqrt(n)*1.15) * clamp(scale,.79,1.22),
      x:owners.reduce((sum,o)=>sum+o.x,0)/n + radius*Math.cos(angle),
      y:owners.reduce((sum,o)=>sum+o.y,0)/n + radius*Math.sin(angle)
    }
    tags.push(tag)
    for (const owner of owners) edges.push([owner,tag])
  }
  repel([...hubs, ...articles, ...tags], 14, Math.max(9,Math.min(20*scale,step*.36)))
  tags.sort((a,b)=>b.ids.length-a.ids.length)
  return {hubs, articles, tags, edges, nodes:[...hubs,...articles,...tags], scale}
}
