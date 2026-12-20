// The caller owns the animation clock. All positions, including the dragged one,
// are in graph coordinates, independent of the viewport's pan and zoom.
function forceLayout(visible, area, tagFilter) {
  const graph = layout(visible, area, tagFilter)
  const { hubs, articles, scale } = graph
  // Single-use tags are useful in a close-up but obscure the shared paths at scale.
  const keep = n => n.kind !== 'tag' || n.ids.length > 1 || visible.length <= 12
  const tags = graph.tags.filter(keep)
  const edges = graph.edges.filter(([,b]) => keep(b))
  const nodes = [...hubs, ...articles, ...tags]
  const { x, y, w, h } = area
  const cx = x + w/2, cy = y + h/2
  const unit = Math.sqrt(w*h / Math.max(1, nodes.length))
  const aspect = clamp(w/h, .34, 3)
  // Leave breathing room when a filter narrows the graph to just a few posts.
  const base = unit * Math.min(1, .55 + .04*Math.sqrt(nodes.length))
  let spacing = 1, heat = 1

  // Use the clustered layout as a deterministic seed, then release every hub.
  for (const n of nodes) {
    const u = (n.x-cx)/w, v = (n.y-cy)/h
    n.x = cx + w*(.4*u - .63*v)
    n.y = cy + h*(.63*u + .4*v)
    n.fixed = false
    n.vx = n.vy = 0
    n.mass = n.kind === 'post' ? 1 : 1 + Math.sqrt(n.ids.length)*.7
    n.r *= Math.min(1,unit/27)
    // Reserve extra room for the topic icon and its caption.
    n.pad = n.r + (n.kind === 'hub' ? Math.min(28,unit*.52) : Math.min(6,unit*.09))
  }
  // Tag springs have a shorter rest length than category spokes, so shared
  // terms can pull their articles together even across subject boundaries.
  const springs = edges.map(([a,b]) => {
    const topic = a.kind === 'hub'
    const degree = Math.sqrt((topic ? a : b).ids.length)
    const length = topic ? .86 + degree*.18 : .47 + degree*.10
    return { a, b, length, strength: topic ? .074 : .15 }
  })

  function reheat() { heat = Math.max(heat, .8) }
  function setSpacing(value) {
    if (!Number.isFinite(Number(value))) return
    spacing = clamp(value,.65,1.6)
    reheat()
  }
  function tick(pinnedNode = null) {
    if (pinnedNode) heat = Math.max(heat,.45)
    if (!heat || !nodes.length) return false
    const step = base*Math.sqrt(spacing)
    const range2 = (4.5*step)**2
    const charge = .026*step*step
    for (const n of nodes) {
      // Gravity and soft borders prevent the outermost nodes lining up on a wall.
      const mx = Math.min(w*.5, n.pad+w*.08), my = Math.min(h*.5, n.pad+h*.08)
      n.vx += ((cx-n.x)*.012 + (clamp(n.x,x+mx,x+w-mx)-n.x)*.28)*heat
      n.vy += ((cy-n.y)*.012 + (clamp(n.y,y+my,y+h-my)-n.y)*.28)*heat
    }
    for (const {a,b,length,strength} of springs) {
      const dx = b.x-a.x, dy = b.y-a.y
      const dist = Math.sqrt(dx*dx/aspect + dy*dy*aspect) || .01
      const f = (1 - length*step/dist)*strength*heat
      a.vx += dx*f/a.mass
      a.vy += dy*f/a.mass
      b.vx -= dx*f/b.mass
      b.vy -= dy*f/b.mass
    }
    // Use the viewport's aspect for the force field. Keep actual circles round
    // in the collision pass, including when the user rotates a narrow screen.
    for (let i=0; i<nodes.length; i++) {
      const a = nodes[i]
      for (let j=0; j<i; j++) {
        const b = nodes[j]
        const dx = a.x-b.x, dy = a.y-b.y
        const d2 = dx*dx/aspect + dy*dy*aspect
        if (d2 >= range2) continue
        const f = charge*heat*(1-d2/range2)/(d2+.04*step*step)
        a.vx += dx*f
        a.vy += dy*f
        b.vx -= dx*f
        b.vy -= dy*f
      }
    }
    for (const n of nodes) {
      if (n === pinnedNode) { n.vx = n.vy = 0; continue }
      const speed = Math.sqrt(n.vx*n.vx+n.vy*n.vy)
      const drag = Math.min(.69, .25*unit/(speed || 1))
      n.vx *= drag
      n.vy *= drag
      n.x += n.vx
      n.y += n.vy
    }
    // Resolve remaining overlaps directly, even after the springs cool down.
    for (let i=0; i<nodes.length; i++) {
      const a = nodes[i]
      for (let j=0; j<i; j++) {
        const b = nodes[j], min = a.pad + b.pad
        const dx = a.x-b.x || .001, dy = a.y-b.y
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue
        const d = Math.sqrt(dx*dx + dy*dy)
        if (d >= min) continue
        const shift = min/d-1
        const share = a===pinnedNode ? 0 : b===pinnedNode ? 1 : b.mass/(a.mass+b.mass)
        a.x += dx*shift*share
        a.y += dy*shift*share
        b.x -= dx*shift*(1-share)
        b.y -= dy*shift*(1-share)
      }
    }
    for (const n of nodes) {
      if (n === pinnedNode) continue
      n.x = clamp(n.x,x+n.pad,x+w-n.pad)
      n.y = clamp(n.y,y+n.pad,y+h-n.pad)
    }
    heat *= .955
    if (heat < .015) heat = 0
    return heat > 0
  }
  for (let i=0; i<18; i++) tick()
  return { nodes, hubs, articles, tags, edges, scale, tick, reheat, setSpacing }
}
