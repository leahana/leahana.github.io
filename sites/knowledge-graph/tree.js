// Give each branch its own page so long post titles remain readable at 100%.
// Wide viewports use both sides of the spine. Phones use a single column.
function treeLayout(visible, area, tagFilter, state, selected) {
  const {x,y,w,h} = area
  const twoSides=w>=770 || (h<390 && w>=570)
  const tiny=twoSides?w<910:w<490
  const cx=twoSides?x+w/2:x+(tiny?15:36), cy=y+h/2
  const groupsWithPosts=Object.keys(groups).map(key=>({
    key, members:visible.filter(p=>p.group===key)
  })).filter(b=>b.members.length)
  const hubs=[], articles=[], edges=[]
  const root={kind:'root',title:tagFilter||'全部文章',ids:visible.map(p=>p.id),group:'tag',x:cx,y:cy,r:tiny?13:23}
  const halves=twoSides?[groupsWithPosts.filter((_,i)=>i%2===0),groupsWithPosts.filter((_,i)=>i%2===1)]:[groupsWithPosts]
  for (const [side,branches] of halves.entries()) {
    if (!branches.length) continue
    const direction=twoSides&&!side?-1:1
    const length=twoSides?w/2:area.x+w-cx
    const span=tiny?clamp(length*.245,74,92):clamp(length*.27,115,211)
    const hubWidth=tiny?93:119
    const articleX=cx+direction*(span+hubWidth/2+clamp(length*(tiny?.078:.11),23,82))
    const labelWidth=Math.max(56,(direction===1?x+w-articleX:articleX-x)-19)
    const row=tiny?29:clamp(h/21,25,36)
    const gap=h<220?3:tiny?6:10
    const minimum=tiny?32:38
    const budget=Math.max(0,h-(minimum+gap)*branches.length)
    const pool=branches.filter(b=>!state.folded.has(b.key)).sort((a,b)=>a.members.length-b.members.length)
    let available=budget
    // Short branches yield unused rows to busier categories.
    for (const [index,b] of pool.entries()) {
      const space=minimum+available/(pool.length-index)
      b.count=Math.min(b.members.length,Math.max(1,Math.floor(space/row)))
      b.size=Math.max(minimum,b.count*row,b.members.length>b.count?57:0)
      available-=b.size-minimum
    }
    const total=branches.reduce((a,b)=>a+(b.size||minimum)+gap,0)
    // Fit the minimum heights of the pagers on short, landscape screens.
    const density=Math.min(1,h/total)
    let top=cy-(total-gap)*density/2
    for (const branch of branches) {
      const {key,members,count=0,size=minimum}=branch
      const pages=count?Math.ceil(members.length/count):1
      const index=members.findIndex(p=>p.id===selected)
      const page=index>=0&&count?Math.floor(index/count):clamp(state.pages.get(key)||0,0,pages-1)
      const hub={
        kind:'hub',key,group:key,title:groups[key].title,ids:members.map(p=>p.id),
        x:cx+direction*span,y:top+(size/2-(pages>1?11:0))*density,
        r:14*density,width:hubWidth,direction,density,
        collapsed:!count,page,pages
      }
      hubs.push(hub)
      edges.push([root,hub])
      members.slice(page*count,(page+1)*count).forEach((p,i,rows)=>{
        const node={kind:'post',post:p,group:key,title:p.title,r:4.8,
          x:articleX,y:top+(size/2+(i-(rows.length-1)/2)*row)*density,direction,labelWidth,density}
        articles.push(node)
        edges.push([hub,node])
      })
      top+=(size+gap)*density
    }
  }
  return {root,hubs,articles,tags:[],edges,nodes:[root,...hubs,...articles],tiny,scale:1}
}

function drawTree() {
  const {root,hubs,articles,edges,tiny}=scene
  const scale=clamp(zoom,.55,1.8)
  const active=hover||articles.find(n=>n.post.id===selected)
  for (const [a,b] of edges) {
    const match=active && (a===active || b===active || b.group===active.group && (active.kind==='hub'||b.kind==='hub'))
    ctx.globalAlpha=match?.95:active?.22:.59
    ctx.lineWidth=(b.kind==='hub'?2.4:1.4)*scale
    ctx.strokeStyle=b.color
    ctx.beginPath()
    const from=a.kind==='hub'?a.sx+a.direction*a.width*scale/2:a.sx
    const to=b.kind==='hub'?b.sx-b.direction*b.width*scale/2:b.sx
    const mid=(from+to)/2
    ctx.moveTo(from,a.sy)
    ctx.bezierCurveTo(mid,a.sy,mid,b.sy,to,b.sy)
    ctx.stroke()
  }
  ctx.globalAlpha=1
  drawCenter(root.sx,root.sy,root.r*scale,root.ids.length,tiny)
  // Draw labels beside their branches. Include the entire title in the click target.
  for (const n of articles) {
    const {sx:x,sy:y,direction:d,color:c}=n
    const focused=n===active||n.post.id===selected
    ctx.globalAlpha=active && !n.lit && !focused?.52:1
    arc(x,y,(focused?7:4.7)*scale,c,palette.nodeEdge,1.3)
    const size=(tiny?12:13.5)*scale*Math.max(.85,n.density)
    ctx.font=textFont(size,focused)
    const label=shortTitle(n.title,n.labelWidth*zoom)
    const half=ctx.measureText(label).width/2
    const center=x+d*(half+10*scale)
    caption(label,center,y,focused?c:palette.ink,size,focused)
    hits.push({n,left:center-half-6,right:center+half+6,top:y-size*.9,bottom:y+size*.9})
  }
  ctx.globalAlpha=1
  for (const n of hubs) {
    const {sx:x,sy:y,color:c}=n
    const unit=scale*n.density
    const half=n.width*scale/2, height=(tiny?28:32)*unit
    const top=y-height/2, cy=y
    const strong=hover===n||n.ids.includes(selected)
    ctx.beginPath()
    ctx.roundRect(x-half,top,half*2,height,11*scale)
    ctx.fillStyle=palette.hub
    ctx.fill()
    ctx.fillStyle=c+(strong?'36':'18')
    ctx.fill()
    ctx.lineWidth=strong?2:1.2
    ctx.strokeStyle=c+(strong?'ff':'a6')
    ctx.stroke()
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=palette.ink
    ctx.font=textFont((tiny?11.5:13.5)*scale*Math.max(.85,n.density),true)
    ctx.fillText(n.title,x-3*scale,cy)
    ctx.fillStyle=c
    ctx.font=textFont((tiny?12:14)*scale,true)
    ctx.fillText(n.collapsed?'+':'−',x-half+12*scale,cy)
    ctx.font=textFont((tiny?10:12)*scale,true)
    ctx.fillText(n.ids.length,x+half-14*scale,cy)
    hits.push({n,left:x-half,right:x+half,top,bottom:top+height})
    if (n.pages>1) {
      const py=top+height+12*unit
      caption((n.page+1)+' / '+n.pages,x,py,palette.muted,11*unit)
      for (const step of [-1,1]) {
        const px=x+step*(tiny?31:36)*scale
        const arrow={kind:'page',key:n.key,title:step<0?'上一页':'下一页',page:(n.page+step+n.pages)%n.pages,ids:n.ids}
        arc(px,py,10*unit,palette.hub,c+'66')
        ctx.fillStyle=c
        ctx.font=textFont(17*unit,true)
        ctx.fillText(step<0?'‹':'›',px,py-scale)
        hits.push({n:arrow,left:px-13*scale,right:px+13*scale,top:py-11*unit,bottom:py+12*unit})
      }
    }
  }
}
