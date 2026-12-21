const categories=$('#categories'), inspector=$('#inspector'), collection=$('#collection')
const query=$('#query'), results=$('#results'), help=$('dialog')
let visible=posts, category=null, tagFilter=null, listMode=false, selected=null
let historyIds=[]
function el(type,text,cls) {
  const item=document.createElement(type)
  if (text!==undefined) item.textContent=text
  if (cls) item.className=cls
  return item
}
function icon(id) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','icon')
  svg.setAttribute('aria-hidden','true')
  const use=document.createElementNS(svg.namespaceURI,'use')
  use.setAttribute('href','#'+id)
  svg.append(use)
  return svg
}
function dot(key) {
  const d=el('i','','dot')
  d.style.setProperty('--color','var(--'+key+')')
  return d
}
function button(label,action,cls) {
  const b=el('button',label,cls)
  b.onclick=action
  return b
}
function iconButton(name,label,action) {
  const b=button('',action,'square')
  b.setAttribute('aria-label',label)
  b.title=label
  b.append(icon(name))
  return b
}
function fold(open) {
  $('#fold').setAttribute('aria-expanded',open)
  $('#filters').hidden=!open
  $('#fold span').textContent=(!open && category)?groups[category].title:'主题分类'
}
$('#fold').onclick=()=>{
  fold($('#filters').hidden)
  if (!compact.matches) resetLayout()
}
function initFilters() {
  for (const key of [null,...Object.keys(groups)]) {
    const count=key?posts.filter(p=>p.group===key).length:posts.length
    if (!count) continue
    const b=button(key?groups[key].title:'全部文章',()=>filterBy(key===category?null:key))
    b.dataset.key=key||''
    b.prepend(key?dot(key):icon('grid'))
    b.append(el('span',count))
    categories.append(b)
  }
  fold(!compact.matches)
}
function filterBy(key=null, tag=null) {
  treeState.folded.clear()
  treeState.pages.clear()
  category=key
  tagFilter=tag
  selected=null
  inspector.hidden=true
  historyIds=[]
  visible=posts.filter(p=>(!category || category===p.group) && (!tag || p.tags.includes(tag)))
  fold(!compact.matches && !$('#filters').hidden)
  $('#entries').scrollTop=0
  render()
}
function render() {
  for (const b of categories.children) b.setAttribute('aria-pressed',!tagFilter && (category||'')===b.dataset.key)
  const ids=new Set(visible.map(p=>p.id))
  const stats=[
    [visible.length,'文章'],
    [new Set(visible.flatMap(p=>p.tags)).size,'标签'],
    [links.filter(l=>ids.has(l.source)&&ids.has(l.target)).length,'关联']
  ]
  $('#metrics').replaceChildren(...stats.map(([num,label])=>{
    const item=el('span',label)
    item.prepend(el('b',num))
    return item
  }))
  const tagBar=$('#activeTag')
  tagBar.hidden=!tagFilter
  if (tagFilter) tagBar.replaceChildren(icon('tag'),el('span',tagFilter+' · '+visible.length),iconButton('close','清除标签',()=>filterBy()))
  canvas.hidden=listMode
  collection.hidden=!listMode
  document.body.classList.toggle('show-list',listMode)
  $('#listView').setAttribute('aria-pressed',listMode)
  $('#graphView').setAttribute('aria-pressed',!listMode)
  if (listMode) {
    const title=tagFilter?'标签文章':category?groups[category].title:'全部文章'
    $('#collection h2').textContent=title+' · '+visible.length
    const entries=$('#entries')
    entries.replaceChildren()
    for (const p of visible) {
      const b=button('',()=>openPost(p.id),'entry')
      b.append(dot(p.group),el('span',p.title),el('time',p.date),
        el('small',[groups[p.group].title,...p.tags.slice(0,4)].join('  ·  ')))
      entries.append(b)
    }
  } else resetLayout()
}
function switchMode(list) {
  if (list===listMode) return
  listMode=list
  clearHover()
  render()
}
$('#listView').onclick=()=>switchMode(true)
$('#graphView').onclick=()=>switchMode(false)
$('#labels').onchange=redraw
$('#zoomIn').onclick=()=>scaleBy(1.25)
$('#zoomOut').onclick=()=>scaleBy(1/1.25)
$('#percent').onclick=fit
$('#home').onclick=()=>{ resetViewOptions(); resetLayout(true) }
$('#random').onclick=()=>openPost(visible[Math.floor(Math.random()*visible.length)].id)
$('#helpButton').onclick=()=>help.showModal()
$('#dismiss').onclick=()=>help.close()
help.onclose=redraw
help.onclick=e=>{ if (e.target===help && !help.matches(':hover')) help.close() }
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=async()=>{
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange',()=>{
  $('#full').replaceChildren(icon(document.fullscreenElement?'shrink':'expand'))
  $('#full').title=document.fullscreenElement?'退出全屏':'全屏'
  $('#full').setAttribute('aria-label',$('#full').title)
})

function closePost() {
  selected=null
  inspector.hidden=true
  historyIds=[]
  if (!listMode) restoreView()
}
function openPost(id, viaRelated=false) {
  if (!viaRelated) historyIds=[]
  if (!visible.some(p=>p.id===id)) {
    const trail=historyIds
    filterBy()
    historyIds=trail
  }
  selected=id
  if (compact.matches) fold(false)
  const p=posts[id]
  const row=el('div','','row')
  if (historyIds.length) row.append(iconButton('back','返回上一篇',()=>openPost(historyIds.pop(),true)))
  const meta=el('div',groups[p.group].title,'meta')
  meta.prepend(dot(p.group))
  meta.append(el('time',p.date))
  row.append(meta,iconButton('close','关闭详情',closePost))
  inspector.replaceChildren(row,el('h2',p.title))
  if (p.excerpt) inspector.append(el('p',p.excerpt,'excerpt'))
  const tags=el('div','','tags')
  for (const tag of p.tags) tags.append(button(tag,()=>filterBy(null,tag)))
  inspector.append(tags)
  if (p.url) {
    const a=el('a','阅读原文','original')
    a.href=p.url; a.target='_blank'; a.rel='noopener noreferrer'
    a.append(icon('out'))
    inspector.append(a)
  } else inspector.append(el('p','仅本地 · 博客索引中暂无原文链接','original'))
  const related=[...adjacent[id]].sort((a,b)=>b[1].length-a[1].length||a[0]-b[0])
  if (related.length) inspector.append(el('h3','关联文章 · '+related.length))
  else inspector.append(el('h3','暂无共享标签的文章'))
  for (const [next,shared] of related) {
    const entry=button(posts[next].title,()=>{
      historyIds.push(id)
      openPost(next,true)
    },'similar')
    entry.prepend(dot(posts[next].group))
    entry.append(el('small','共同标签  '+shared.join(' · ')))
    inspector.append(entry)
  }
  inspector.hidden=false
  inspector.scrollTop=0
  if (!listMode) {
    clearHover()
    if (view==='tree' && !scene.articles.some(n=>n.post.id===selected)) {
      buildScene(true,true)
    }
    revealPost()
  }
}

const normalize=text=>text.toLocaleLowerCase().replace(/[\s_-]+/g,'')
let option=-1
function hideResults(clear=false) {
  results.hidden=true
  option=-1
  if (clear) {
    query.value=''
    query.blur()
    $('#clear').hidden=true
    $('form kbd').hidden=false
  }
}
function search() {
  const token=normalize(query.value)
  $('#clear').hidden=!query.value
  $('form kbd').hidden=!!query.value
  results.replaceChildren()
  option=-1
  if (!token) return hideResults()
  const tags=[...allTags].filter(([t])=>normalize(t).includes(token))
    .sort(([a,x],[b,y])=>Number(normalize(b)===token)-Number(normalize(a)===token) || y.length-x.length)
  const matches=posts.filter(p=>normalize(p.title).includes(token) || p.tags.some(t=>normalize(t).includes(token)))
    .sort((a,b)=>Number(normalize(b.title).includes(token))-Number(normalize(a.title).includes(token)))
  for (const [label,ids] of tags) {
    const b=button(label,()=>{hideResults(true); filterBy(null,label)})
    b.prepend(icon('tag'))
    b.append(el('small',ids.length+' 篇'))
    results.append(b)
  }
  for (const p of matches) {
    const b=button(p.title,()=>{hideResults(true); openPost(p.id)})
    b.prepend(dot(p.group))
    results.append(b)
  }
  if (!results.childElementCount) results.append(el('p','没有找到匹配的文章或标签，试试其他关键词。'))
  results.hidden=false
  results.scrollTop=0
}
query.oninput=search
query.onfocus=search
query.onclick=search
query.onkeydown=e=>{
  if (e.isComposing || !['ArrowDown','ArrowUp'].includes(e.key)) return
  const items=[...results.querySelectorAll('button')]
  if (!items.length) return
  e.preventDefault()
  option=(option+(e.key==='ArrowDown'?1:option===-1?0:-1)+items.length)%items.length
  items.forEach((item,i)=>item.classList.toggle('current',i===option))
  items[option].scrollIntoView({block:'nearest'})
}
$('form').onsubmit=e=>{
  e.preventDefault()
  if (!results.hidden) results.querySelectorAll('button')[Math.max(0,option)]?.click()
}
$('#clear').onclick=()=>{hideResults(true); query.focus()}
document.addEventListener('pointerdown',e=>{
  if (!e.target.closest('.finder')) hideResults(true)
  if (compact.matches && !$('#filters').hidden && !e.target.closest('#topics')) {
    fold(false)
    if (e.target===canvas) e.stopPropagation()
  }
},true)
document.addEventListener('keydown',e=>{
  if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || help.open) return
  if (e.key==='Escape') {
    if (query===document.activeElement || !results.hidden) hideResults(true)
    else if (selected!==null) closePost()
    else if (compact.matches && !$('#filters').hidden) fold(false)
    else if (tagFilter || category) filterBy()
    else if (!listMode) resetLayout()
    return
  }
  if (query===document.activeElement || e.target===$('#spacing')) return
  if (e.key==='/') { e.preventDefault(); query.focus(); query.select() }
  if (listMode) return
  if (e.key==='+' || e.key==='=') scaleBy(1.25)
  if (e.key==='-') scaleBy(1/1.25)
  if (e.key==='0') resetLayout()
})
let resizeFrame
compact.addEventListener('change',()=>fold(!compact.matches))
window.addEventListener('resize',()=>{
  cancelAnimationFrame(resizeFrame)
  resizeFrame=requestAnimationFrame(()=>resetLayout())
})
initThemes()
initLayouts()
initFilters()
render()
