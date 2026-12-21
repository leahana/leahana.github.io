const $ = s => document.querySelector(s)
const canvas = $('#map')
const ctx = canvas.getContext('2d')
const tip = $('#tip')
const compact = matchMedia('(max-width:900px), (max-height:580px)')
let width, height, area, bounds, scene, returnView
let zoom = 1, dx = 0, dy = 0, hover = null, frame = 0
let hits = []
function measure() {
  width = canvas.clientWidth
  height = canvas.clientHeight
  const pixel = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * pixel)
  canvas.height = Math.round(height * pixel)
  ctx.setTransform(pixel,0,0,pixel,0,0)
  // The canvas fills the viewport, but only the part inside the glass panel is visible.
  const panel = getComputedStyle(canvas.parentElement,'::before')
  bounds = {
    left:parseFloat(panel.left)+8, right:width-parseFloat(panel.right)-8,
    top:parseFloat(panel.top)+8, bottom:height-parseFloat(panel.bottom)-8
  }
  const top = $('#layouts').getBoundingClientRect().bottom-canvas.parentElement.getBoundingClientRect().top+9
  area = {x:bounds.left, y:top, w:Math.max(140,bounds.right-bounds.left),
    h:Math.max(125,bounds.bottom-top-50)}
}
function redraw() {
  if (!frame) frame = requestAnimationFrame(paint)
}
function fit() {
  zoom = 1; dx = dy = 0
  returnView = null
  hover = null
  tip.hidden = true
  if (selected !== null) revealPost()
  redraw()
}
function resetLayout(animate=false) {
  if (listMode) return
  measure()
  buildScene(animate===true)
}
function openArea() {
  const side = selected!==null && width>620
  const sheet = selected!==null && width<=620
  return {
    x:area.x, y:area.y,
    w:side ? $('#inspector').offsetLeft-area.x : area.w,
    h:sheet ? $('#inspector').offsetTop-area.y : area.h
  }
}
function revealPost() {
  const n = scene.articles.find(n=>n.post.id === selected)
  if (!n) return
  if (!returnView) returnView={x:dx,y:dy}
  // Pan toward the related articles without changing the reader's zoom or node positions.
  const box = openArea()
  const neighbors = scene.articles.filter(a=>adjacent[selected].has(a.post.id))
  function offset(axis, size) {
    const mean = neighbors.reduce((sum,a)=>sum+a[axis],n[axis])/(neighbors.length+1)
    const center = box[axis]+size/2
    return center-n[axis]*zoom + clamp((n[axis]-mean)*zoom,-size*.22,size*.22)
  }
  dx = offset('x',box.w)
  dy = offset('y',box.h)
  redraw()
}
function restoreView() {
  if (returnView) {dx=returnView.x; dy=returnView.y; returnView=null}
  redraw()
}
function scaleBy(factor, x, y) {
  const box = openArea()
  x ??= box.x+box.w/2
  y ??= box.y+box.h/2
  returnView=null
  const next = clamp(zoom*factor,.4,4)
  dx = x-(x-dx)*next/zoom
  dy = y-(y-dy)*next/zoom
  zoom = next
  clearHover()
  redraw()
}
function arc(x,y,r,fill,stroke,line=1) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  if (fill) { ctx.fillStyle=fill; ctx.fill() }
  if (stroke) { ctx.lineWidth=line; ctx.strokeStyle=stroke; ctx.stroke() }
}
function glow(x,y,r,c,alpha) {
  const g = ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,c+alpha)
  g.addColorStop(1,c+'00')
  ctx.fillStyle = g
  ctx.fillRect(x-r,y-r,2*r,2*r)
}
const textFont = (size,bold) => (bold?"650 ":"500 ")+size+"px "+palette.bodyFont
function caption(text,x,y,color,size,bold=false) {
  ctx.font = textFont(size,bold)
  ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.strokeStyle=palette.halo; ctx.lineJoin='round'; ctx.lineWidth=4
  ctx.strokeText(text,x,y)
  ctx.fillStyle=color
  ctx.fillText(text,x,y)
}
function renderHub(n) {
  const {sx:x,sy:y,sr:r,color:c} = n
  glow(x,y,r*2.45,c,palette.glow)
  arc(x,y,r+5,c+'18',c+'65')
  const bg = ctx.createLinearGradient(x-r,y-r,x+r,y+r)
  bg.addColorStop(0,c+'ee')
  bg.addColorStop(1,c+palette.hubFade)
  arc(x,y,r,palette.hub)
  arc(x,y,r,bg,c,1.8)
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(r/23,r/23)
  ctx.translate(-12,-12)
  ctx.strokeStyle='white'; ctx.lineWidth=1.8; ctx.lineCap='round'; ctx.lineJoin='round'
  ctx.stroke(n.path)
  ctx.restore()
  const size = clamp(r*.7, width<620?13:15, 21)
  const title = n.title.length > 20 ? n.title.slice(0,18)+'…' : n.title
  ctx.font=textFont(size,true)
  const half=ctx.measureText(title).width/2
  // Keep a caption on the same side while it rotates unless another hub blocks it.
  const up=scene.orbit && y<scene.root.sy-4 ? -1 : 1
  const choices=[[0,up],[0,-up],[-1,0],[1,0],[-.6,up],[.6,up],[-.6,-up],[.6,-up]]
  if (n.captionSide) choices.unshift(n.captionSide)
  for (const side of choices) {
    const lx=x+side[0]*(r+half+8), ly=y+side[1]*(r+size*.5+9)
    const box={left:lx-half-3,right:lx+half+3,top:ly-size*.65,bottom:ly+size*.65,n}
    if (box.left<bounds.left || box.right>bounds.right || box.top<area.y-4 || box.bottom>area.y+area.h+5) continue
    if (hits.some(b=>b.left<box.right && b.right>box.left && b.top<box.bottom && b.bottom>box.top)) continue
    const blocks=m=>m!==n && Math.hypot(m.sx-clamp(m.sx,box.left,box.right),
      m.sy-clamp(m.sy,box.top,box.bottom))<m.sr+5
    if (scene.hubs.some(blocks) || (scene.root && blocks(scene.root))) continue
    n.captionSide=side
    caption(title,lx,ly,palette.ink,size,true)
    hits.push(box)
    break
  }
}
function renderDot(n, active) {
  const {sx:x,sy:y,sr:r,color:c} = n
  const article = n.kind === 'post'
  if (active) {
    glow(x,y,r*3.8,c,'90')
    arc(x,y,r+5,c+'39',palette.ink,1.7)
  }
  if (article) {
    glow(x,y,r*2.4,c,'44')
    arc(x,y,r,c,palette.nodeEdge,1.15)
    arc(x-r*.18,y-r*.26,r*.61,palette.nodeShine)
  } else if (n.ids.length>1) {
    arc(x,y,r,palette.hub,c,1.55)
    arc(x,y,r*.57,c)
  } else arc(x,y,r,c+'c9')
}
// Prefer the full topic or an informative first phrase over arbitrary truncation.
function shortTitle(title, limit) {
  const first = title.split(/：|——|[（(]/)[0].trim()
  const text = first.length >= 6 ? first : title
  if (ctx.measureText(text).width <= limit) return text
  let brief = ''
  for (const char of text) {
    if (ctx.measureText(brief+char+'…').width > limit) break
    brief += char
  }
  return brief.trimEnd()+'…'
}
function renderNames() {
  const size = clamp(14*Math.sqrt(zoom), width<620?11:12,18)
  const detail = visible.length<posts.length || zoom>=1.55
  const labels = $('#labels').checked
  const leadTags = new Set(scene.hubs.filter(h=>h.ids.length<=2).map(h=>posts[h.ids[0]].tags[0]))
  const names = labels ? scene.tags.filter(n => n.ids.length>=2 ||
    (selected!==null && n.ids.includes(selected)) || detail || leadTags.has(n.title)) : []
  if (!detail) names.sort((a,b)=>Number(leadTags.has(b.title))-Number(leadTags.has(a.title)))
  if (detail) names.unshift(...scene.articles)
  if (selected!==null) {
    const article=scene.articles.find(n=>n.post.id===selected)
    if (article && !detail) names.unshift(article)
    names.sort((a,b)=>Number(b.post?.id===selected)-Number(a.post?.id===selected) || Number(b.lit)-Number(a.lit))
  }
  const occupied = [...hits]
  for (const elem of [$('#topics'),$('#inspector'),$('#activeTag'),$('#random'),$('#metrics'),$('#controls'),$('#layouts'),$('#layoutActions')]) {
    if (!elem.offsetWidth) continue
    const rect = elem.getBoundingClientRect()
    const y0 = canvas.getBoundingClientRect().top
    occupied.push({left:rect.left-6,right:rect.right+6,top:rect.top-y0-4,bottom:rect.bottom-y0+4})
  }
  for (const n of scene.nodes) {
    if (n.kind==='tag' && n.ids.length===1) continue
    if (selected!==null && !n.lit && n.kind!=='hub') continue
    const r = n.sr + (n.kind==='hub'?6:1)
    occupied.push({left:n.sx-r,right:n.sx+r,top:n.sy-r,bottom:n.sy+r})
  }
  const overlap = a => occupied.some(b=>a.left<b.right+3 && a.right>b.left-3 && a.top<b.bottom+2 && a.bottom>b.top-2)
  let printed = 0
  const maxNames = clamp(Math.floor(area.w*area.h/(detail?14300:20500)*zoom**1.5),detail?10:7,95)
  for (const n of names) {
    if (printed >= maxNames) break
    if (n.title==='设计模式' && visible.some(p=>p.group==='patterns')) continue
    const post=n.kind==='post'
    const s = n.ids?.length>=4 ? size+1 : size
    ctx.font=textFont(s,post)
    const label = post ? shortTitle(n.title,clamp(area.w*.21,91,186)) : n.title
    const half = ctx.measureText(label).width/2
    const h = s*.64
    const options = [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,1],[1,1],[-1,-1],
      [.5,-1],[-.5,-1],[.5,1],[-.5,1]]
    for (const [dirX,dirY] of options) {
      const x = n.sx + dirX*(half+n.sr+6), y = n.sy + dirY*(h+n.sr+4)
      const box = {left:x-half,right:x+half,top:y-h,bottom:y+h,n}
      if (box.left<bounds.left || box.right>bounds.right ||
          box.top<bounds.top || box.bottom>bounds.bottom || overlap(box)) continue
      ctx.globalAlpha=n.lit ? 1 : .24
      caption(label,x,y,post?palette.ink:n.ids.length>2?palette.label:palette.labelSoft,s,post)
      occupied.push(box)
      hits.push(box)
      printed++
      break
    }
  }
  ctx.globalAlpha=1
}
function paint(now) {
  frame = 0
  if (!scene || listMode) return
  const progress=advance(now)
  const percent=Math.round(zoom*100)+'%'
  if ($('#percent').textContent!==percent) $('#percent').textContent=percent
  $('#zoomIn').disabled=zoom>=4
  $('#zoomOut').disabled=zoom<=.4
  ctx.clearRect(0,0,width,height)
  hits = []
  const {hubs,articles,tags,edges,nodes} = scene
  const active = hover || articles.find(n=>n.post.id===selected)
  const focus = !active ? null : new Set(active.kind==='post' ?
    [active.post.id,...adjacent[active.post.id].keys()] : active.ids)
  for (const n of nodes) {
    n.color = palette[n.group]
    n.sx = n.x*zoom+dx
    n.sy = n.y*zoom+dy
    if (progress<1 && n.startX!==undefined) {
      n.sx=n.startX+(n.sx-n.startX)*progress
      n.sy=n.startY+(n.sy-n.startY)*progress
    }
    n.sr = n.r * clamp(zoom**.53,.63,1.72)
    n.lit = !focus || n===active || (n.kind==='post'?focus.has(n.post.id)
      : active.kind==='post'? n.ids.includes(active.post.id) : n.ids.some(i=>focus.has(i)))
  }
  if (view==='tree') return drawTree()
  if (scene.orbit) drawOrbits()
  for (const n of hubs) glow(n.sx,n.sy,Math.min(410,n.sr*10),n.color,palette.aura)
  for (const [a,b] of edges) {
    const strong = focus && a.lit && b.lit
    const twig = b.kind==='tag' && b.ids.length===1
    ctx.globalAlpha=strong ? .84 : focus ? .07 : twig ? palette.twigAlpha : a.kind==='hub' ? palette.edgeAlpha*.85 : palette.edgeAlpha
    if (scene.orbit && !strong) ctx.globalAlpha*=a.kind==='hub'?.84:.38
    ctx.lineWidth=strong ? 1.7 : twig ? .85 : 1
    let stroke=a.color
    if (a.color!==b.color) {
      stroke=ctx.createLinearGradient(a.sx,a.sy,b.sx,b.sy)
      stroke.addColorStop(0,a.color)
      stroke.addColorStop(1,b.color)
    }
    ctx.strokeStyle=stroke
    ctx.beginPath()
    ctx.moveTo(a.sx,a.sy)
    const bend = a.kind==='hub' ? .042 : .075
    ctx.quadraticCurveTo((a.sx+b.sx)/2 + (a.sy-b.sy)*bend,(a.sy+b.sy)/2 + (b.sx-a.sx)*bend,b.sx,b.sy)
    ctx.stroke()
  }
  for (const arr of [tags,articles,hubs]) for (const n of arr) {
    ctx.globalAlpha=n.lit ? 1 : palette.inactive
    if (n.kind==='hub') renderHub(n)
    else renderDot(n,n===active || n.post?.id===selected)
  }
  ctx.globalAlpha=1
  if (scene.orbit) {
    const {sx,sy,sr,ids}=scene.root
    drawCenter(sx,sy,sr,ids.length)
  }
  renderNames()
}
function hit(x,y) {
  for (const b of hits) if (x>b.left && x<b.right && y>b.top && y<b.bottom) return b.n
  let best=null, dist=9
  for (const n of scene.nodes) {
    const d=Math.hypot(n.sx-x,n.sy-y)-n.sr
    if (d < dist) {best=n; dist=d}
  }
  return best
}
function point(e) {
  const rect=canvas.getBoundingClientRect()
  return {x:e.clientX-rect.left,y:e.clientY-rect.top}
}
function clearHover() {
  if (hover) { hover=null; redraw() }
  tip.hidden=true
  canvas.style.cursor='grab'
}
function hint(n,x,y) {
  if (!n) return clearHover()
  if (hover!==n) {
    hover=n
    redraw()
    canvas.style.cursor='pointer'
    const desc=n.kind==='root'?(scene.orbit?'点击切换自动旋转':'点击展开或收起所有分类')
      : n.kind==='page'?groups[n.key].title+' · 第 '+(n.page+1)+' 页'
      : view==='tree' && n.kind==='hub'?(n.collapsed?'点击展开':'点击折叠')+' · '+n.ids.length+' 篇文章'
      : n.kind==='post'?groups[n.post.group].title+' · '+n.post.date+' · '+adjacent[n.post.id].size+' 篇关联文章'
      : (n.kind==='tag'?'标签':'主题')+' · '+n.ids.length+' 篇文章'
    tip.textContent=n.title
    tip.append(el('small',desc))
    tip.hidden=false
  }
  tip.style.left=clamp(x+17,10,width-tip.offsetWidth-10)+'px'
  tip.style.top=(y+tip.offsetHeight+23>height?y-tip.offsetHeight-16:y+16)+'px'
}
let drag=null, pinch=0
const points = new Map()
function distance() {
  const [a,b]=points.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
}
canvas.addEventListener('pointerdown',e=>{
  if (e.button!==0) return
  clearHover()
  transition=null
  const p=point(e)
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId,p)
  if (points.size>1) { pinch=distance(); drag=null; return }
  drag={start:p, x:dx, y:dy, node:hit(p.x,p.y), moved:false}
  if (scene.orbit) drag.startAngle=angle-polarAngle(p)
  canvas.style.cursor='grabbing'
})
canvas.addEventListener('pointermove',e=>{
  const p=point(e)
  if (!points.has(e.pointerId)) {
    if (e.pointerType!=='touch') hint(hit(p.x,p.y),p.x,p.y)
    return
  }
  points.set(e.pointerId,p)
  if (points.size===2 && pinch) {
    const [a,b]=points.values()
    const d=distance()
    scaleBy(d/pinch,(a.x+b.x)/2,(a.y+b.y)/2)
    pinch=d
  } else if (drag) {
    const mx=p.x-drag.start.x, my=p.y-drag.start.y
    if (!drag.moved && Math.hypot(mx,my)<5) return
    drag.moved=true
    if (drag.node && scene.orbit) {
      angle=drag.startAngle+polarAngle(p)
      scene.rotate(angle)
    } else if (drag.node && view!=='tree') {
      drag.node.x=(p.x-dx)/zoom; drag.node.y=(p.y-dy)/zoom
      scene.reheat?.()
    } else { returnView=null; dx=drag.x+mx; dy=drag.y+my }
    redraw()
  }
})
function endPointer(e) {
  points.delete(e.pointerId)
  const tap=drag && !drag.moved && e.type==='pointerup'
  const node=drag?.node
  drag=null
  clearHover()
  redraw()
  if (!tap) return
  if (!node) { if (selected!==null) closePost(); else if (tagFilter || category) filterBy(); return }
  if (view==='tree' && node.kind!=='post') toggleTree(node)
  else if (node.kind==='root') toggleSpin()
  else if (node.kind==='post') openPost(node.post.id)
  else if (node.kind==='tag') filterBy(null,node.title)
  else filterBy(category || tagFilter ? null : node.key)
}
canvas.addEventListener('pointerup',endPointer)
canvas.addEventListener('pointercancel',endPointer)
canvas.addEventListener('pointerleave',clearHover)
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  const {x,y}=point(e)
  scaleBy(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-180,180)*.0017),x,y)
},{passive:false})
canvas.addEventListener('keydown',e=>{
  const arrows = {ArrowUp:[0,45],ArrowDown:[0,-45],ArrowLeft:[45,0],ArrowRight:[-45,0]}
  if (arrows[e.key]) {
    e.preventDefault()
    returnView=null
    dx+=arrows[e.key][0]; dy+=arrows[e.key][1]
    redraw()
  }
})
