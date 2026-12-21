// Work on a unit circle, then project onto the viewport's ellipse. The minor
// radius bounds the separation between any two points throughout a rotation.
function orbitLayout(visible, area, tagFilter) {
  const {x,y,w,h} = area
  const scale = clamp(Math.sqrt(w*h/660000), .58, 1.4)
  const cx = x+w/2, cy = y+h/2
  const rx = w/2-clamp(w*.045,16,56), ry = h/2-clamp(h*.055,14,38)
  const minor = Math.min(rx,ry)
  const rings = [.38,.65,.765,.88,1]
  const tau = Math.PI*2
  const hubs = [], articles = [], tags = [], edges = []
  const positions = new Map()
  const owners = new Map()
  const place = (node,ring,angle) => {
    positions.set(node,{u:ring*Math.cos(angle),v:ring*Math.sin(angle)})
  }

  // Alternate the smaller subjects with larger ones. Reserve part of the
  // circle equally for their icons, then share the rest by article count.
  const order = ['ai','mindset','patterns','backend','gaming','tools','other']
  const buckets = tagFilter ? [['tag',visible]] : order.map(key=>
    [key,visible.filter(p=>p.group===key)]).filter(([,members])=>members.length)
  let start = -Math.PI
  for (const [key,members] of buckets) {
    if (!members.length) continue
    const span = tau*(.46/buckets.length+.54*members.length/visible.length)
    const meta = groups[key]
    const hubSpace = minor*rings[0]*Math.sin(Math.min(span,Math.PI)/2)
    const hub = {
      kind:'hub', fixed:true, key, group:key, title:tagFilter || meta.title,
      path:new Path2D(meta?.icon || 'M3 3h9l10 10-9 9L3 12Z M8 7.8h.3'),
      ids:members.map(p=>p.id),
      r:Math.min(hubSpace*.92,minor*.105,(16+Math.sqrt(members.length))*scale)
    }
    hubs.push(hub)
    place(hub,rings[0],buckets.length===1 ? -Math.PI/2 : start+span/2)

    // Stagger neighboring tracks, leaving a little space at sector boundaries.
    const count = members.length
    const tracks = count<6 ? [rings[2]] : count<12 ? [rings[1],rings[3]] : rings.slice(1,4)
    const inset = buckets.length===1 ? 0 : Math.min(.07,span*.1)
    members.forEach((post,i)=>{
      const track = i%tracks.length
      const slots = Math.ceil((count-track)/tracks.length)
      const offset = (track-(tracks.length-1)/2)*.21
      const pitch = (span-2*inset)/slots
      const angle = start+inset+pitch*(Math.floor(i/tracks.length)+.5+offset)
      // If a topic grows, cap each star by half the local chord length.
      const room = minor*tracks[track]*Math.sin(Math.min(pitch,Math.PI)/2)
      const node = {
        kind:'post', post, group:post.group, title:post.title,
        r:Math.min(room*.84,minor*.041,(4.5+Math.sqrt(adjacent[post.id].size)*.75)*scale)
      }
      articles.push(node)
      edges.push([hub,node])
      place(node,tracks[track],angle)
      for (const label of post.tags) {
        if (label===tagFilter) continue
        if (!owners.has(label)) owners.set(label,[])
        owners.get(label).push(node)
      }
    })
    start += span
  }

  // Only the most frequent shared tags get a star. Snap each to a free
  // outer slot near its owners' average direction to limit crossing lines.
  const limit = clamp(Math.floor(minor/16),4,14)
  const shared = [...owners].filter(([,nodes])=>nodes.length>1)
    .sort((a,b)=>b[1].length-a[1].length).slice(0,limit)
  const divisions = limit*3
  const slots = new Set(Array.from({length:divisions},(_,i)=>i))
  for (const [title,nodes] of shared) {
    const counts = new Map()
    let u=0, v=0
    for (const n of nodes) {
      counts.set(n.group,(counts.get(n.group)||0)+1)
      u += positions.get(n).u
      v += positions.get(n).v
    }
    const group = [...counts].sort((a,b)=>b[1]-a[1])[0][0]
    const tag = {
      kind:'tag', group, title, ids:nodes.map(n=>n.post.id),
      r:Math.min(minor*.045,(4.6+Math.sqrt(nodes.length)*.9)*scale)
    }
    let slot, best=-Infinity
    for (const i of slots) {
      const angle = tau*i/divisions
      const score = u*Math.cos(angle)+v*Math.sin(angle)
      if (score>best) { slot=i; best=score }
    }
    // Three slots per tag guarantee room even when every tag has the same owners.
    for (let d=-1; d<=1; d++) slots.delete((slot+d+divisions)%divisions)
    tags.push(tag)
    place(tag,rings[4],tau*slot/divisions)
    for (const n of nodes) edges.push([n,tag])
  }

  // Always rotate the initial coordinates so repeated turns cannot drift.
  function rotate(angle) {
    const cos = Math.cos(angle), sin = Math.sin(angle)
    for (const [node,{u,v}] of positions) {
      node.x = cx+rx*(u*cos-v*sin)
      node.y = cy+ry*(u*sin+v*cos)
    }
  }
  rotate(0)
  return {hubs,articles,tags,edges,nodes:[...hubs,...articles,...tags],
    scale,orbit:{cx,cy,rx,ry,rings},rotate}
}
