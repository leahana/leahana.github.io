// A layout changes node geometry, never the index or the reader's theme.
const defaultLayout='force'
const layouts={
  cluster:{name:'聚类图',icon:'cluster',build:layout,tip:'按分类分组，拖动节点微调位置'},
  force:{name:'力导向图',icon:'forces',build:forceLayout,tip:'拖动节点牵引邻居，调整节点间距'},
  tree:{name:'树状图',icon:'branches',build:treeLayout,tip:'展开分类，逐页浏览文章标题'},
  orbit:{name:'星图',icon:'orbits',build:orbitLayout,tip:'拖动星点旋转轨道，点击中心自动旋转'}
}
const layoutKey='mamimi:graph-layout'
const savedLayout=readPreference(layoutKey)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const treeState={folded:new Set(), pages:new Map()}
let view=Object.hasOwn(layouts,savedLayout)?savedLayout:defaultLayout
let spinning=false, angle=0, lastTime=0, transition=null
function initLayouts() {
  for (const [id,entry] of Object.entries(layouts)) {
    const b=button(entry.name,()=>{
      if (view===id) return
      view=id
      spinning=false
      try { localStorage.setItem(layoutKey,id) } catch { /* Offline storage may be blocked. */ }
      resetLayout(true)
    })
    b.prepend(icon(entry.icon))
    b.dataset.view=id
    b.title=entry.tip
    $('#layouts').append(b)
  }
  $('#spacing').oninput=e=>{
    scene.setSpacing(Number(e.target.value)/100)
    redraw()
  }
  $('#layoutAction').onclick=()=>{
    if (view==='orbit') toggleSpin()
    else if (view==='tree') toggleTree()
  }
}
function updateTools() {
  document.body.dataset.layout=view
  for (const b of $('#layouts').children) b.setAttribute('aria-pressed',b.dataset.view===view)
  $('#spacingControl').hidden=view!=='force'
  const action=$('#layoutAction')
  action.hidden=view!=='tree' && view!=='orbit'
  action.removeAttribute('aria-pressed')
  if (view==='tree') {
    const expanded=scene.hubs.every(n=>!n.collapsed)
    action.replaceChildren(icon(expanded?'minus':'plus'),expanded?'全部收起':'全部展开')
  } else if (view==='orbit') {
    action.setAttribute('aria-pressed',spinning)
    action.replaceChildren(icon(spinning?'pause':'spin'),spinning?'暂停旋转':'自动旋转')
  }
}
function toggleSpin() {
  if (selected!==null) closePost()
  spinning=!spinning
  lastTime=0
  clearHover()
  updateTools()
  redraw()
}
function toggleTree(n) {
  if (selected!==null) closePost()
  if (!n || n.kind==='root') {
    const expanded=scene.hubs.every(h=>!h.collapsed)
    treeState.folded.clear()
    if (expanded) for (const h of scene.hubs) treeState.folded.add(h.key)
  } else if (n.kind==='page') treeState.pages.set(n.key,n.page)
  else if (!treeState.folded.delete(n.key)) treeState.folded.add(n.key)
  buildScene(true,true)
}
function resetViewOptions() {
  treeState.folded.clear()
  treeState.pages.clear()
  angle=0
  spinning=false
  $('#spacing').value=100
}
function nodeID(n) {
  return n.kind+':'+(n.post?.id??n.key??n.title)
}
function buildScene(animate,keepCamera=false) {
  const previous=scene
  transition=null
  lastTime=0
  if (view==='tree' && selected!==null) treeState.folded.delete(posts[selected].group)
  scene=layouts[view].build(visible,area,tagFilter,treeState,selected)
  if (scene.tick) scene.setSpacing(Number($('#spacing').value)/100)
  if (scene.orbit) {
    scene.rotate(angle)
    const {cx,cy,rx,ry}=scene.orbit
    scene.root={kind:'root',group:'tag',x:cx,y:cy,r:Math.min(31,Math.min(rx,ry)*.17),
      ids:visible.map(p=>p.id),title:'星图'}
    scene.nodes.push(scene.root)
  }
  updateTools()
  clearHover()
  if (!keepCamera) fit()
  else redraw()
  if (animate && previous && !reducedMotion.matches) {
    const from=new Map(previous.nodes.map(n=>[nodeID(n),n]))
    for (const n of scene.nodes) {
      const old=from.get(nodeID(n))||from.get('hub:'+n.group)
      if (!Number.isFinite(old?.sx)) continue
      n.startX=old.sx
      n.startY=old.sy
    }
    transition={start:performance.now(),duration:keepCamera?280:520}
  }
}
// There is a single animation clock for transitions, force settling and star rotation.
// After settling there are no scheduled frames unless rotation was explicitly enabled.
function advance(now) {
  const pinned=drag?.moved?drag.node:null
  if (scene.tick && (!hover || pinned)) {
    const anchor=selected!==null && !pinned && scene.articles.find(n=>n.post.id===selected)
    const before=anchor && [anchor.x,anchor.y]
    if (reducedMotion.matches && !pinned) {
      for (let i=0;i<140 && scene.tick();i++) { /* settle before painting */ }
    } else if (scene.tick(pinned)) redraw()
    if (anchor) {
      dx+=(before[0]-anchor.x)*zoom
      dy+=(before[1]-anchor.y)*zoom
    }
  }
  if (scene.orbit && spinning && !hover && !drag && selected===null && !help.open) {
    if (lastTime) angle+=(Math.min(now-lastTime,50))*.00014
    scene.rotate(angle)
    redraw()
  }
  lastTime=now
  if (!transition) return 1
  const t=clamp((now-transition.start)/transition.duration,0,1)
  if (t<1) redraw()
  else transition=null
  return 1-(1-t)**3
}
function polarAngle(point) {
  const {cx,cy,rx,ry}=scene.orbit
  return Math.atan2(((point.y-dy)/zoom-cy)/ry,((point.x-dx)/zoom-cx)/rx)
}
function drawCenter(x,y,r,count,tiny=false) {
  const c=palette.accent
  glow(x,y,r*2.65,c,palette.glow)
  arc(x,y,r+4,c+'16',c+'7a')
  arc(x,y,r,palette.hub,c,1.6)
  ctx.fillStyle=palette.accentInk
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font=textFont(clamp(r*.74,10,24),true)
  ctx.fillText(String(count),x,y-(tiny||r<20?0:r*.17))
  if (r>=20 && !tiny) {
    ctx.font=textFont(clamp(r*.39,9,13),false)
    ctx.fillText('文章',x,y+r*.51)
  }
}
function drawOrbits() {
  const {cx,cy,rx,ry,rings}=scene.orbit
  const x=cx*zoom+dx,y=cy*zoom+dy
  ctx.save()
  ctx.lineWidth=1
  for (const [i,k] of rings.entries()) {
    ctx.strokeStyle=palette.accent+(i===0?'52':'37')
    ctx.setLineDash(i===0?[]:[3,5])
    ctx.beginPath()
    ctx.ellipse(x,y,rx*k*zoom,ry*k*zoom,0,0,2*Math.PI)
    ctx.stroke()
  }
  ctx.restore()
  for (const hub of scene.hubs) {
    ctx.strokeStyle=hub.color+'54'
    ctx.lineWidth=1.3
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(hub.sx,hub.sy)
    ctx.stroke()
  }
}
