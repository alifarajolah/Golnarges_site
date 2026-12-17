import * as T from '/Golnarges_site/three/three.module.js'
import {colors,papers,ribbons,flower,bloom,positionFlower,greens,wrapping} from './floral.js'

const $=s=>document.querySelector(s),host=$('#canvas'),catalog=JSON.parse(host.dataset.catalog)
const prices=host.dataset.rates.split(',').map(Number)
const clamp=T.MathUtils.clamp
function placement(i){
  const r=57*Math.sqrt(i),a=i*2.4
  return {x:Math.round(r*Math.cos(a)),y:Math.round(239-.49*r),z:Math.round(r*Math.sin(a))}
}
function decode(raw){
  try{
    const d=JSON.parse(raw)
    const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
    if(!Array.isArray(d.flowers)||!valid(d.flowers.length,1,25)||!valid(d.wrap,0,7))return
    const {paper=0,bow=0,ribbon=0}=d
    if(!valid(paper,0,3)||!valid(bow,0,3)||!valid(ribbon,0,7))return
    const flowers=d.flowers.map((f,i)=>{
      if(!valid(f.t,0,catalog.names.length-1)||!valid(f.c,0,colors.length-1))throw Error()
      if(d.version===2){
        if(!valid(f.x,-237,237)||!valid(f.z,-237,237)||!valid(f.y,85,300))throw Error()
        return f
      }
      if(!valid(f.h,-4,4)||!valid(f.x,-5,5))throw Error()
      const a=i*2.4+f.x*.14,r=Math.sqrt(i)*56
      return {t:f.t,c:f.c,x:clamp(Math.round(r*Math.cos(a)+10*f.x),-237,237),z:Math.round(r*Math.sin(a)),y:clamp(Math.round(248-r*.47+f.h*17),85,300)}
    })
    return {version:2,flowers,wrap:d.wrap,paper,bow,ribbon}
  }catch{return null}
}
function linked(){try{return decode(decodeURIComponent(location.hash.slice(1)))}catch{return null}}
let design=linked()||decode(sessionStorage.getItem('bouquet'))||{
  version:2,flowers:[0,2,1,0,2,0,1,0,2,0,1,2,0].map((t,i)=>({t,c:t===2?2:i%3===0?1:0,...placement(i)})),
  wrap:0,paper:0,bow:0,ribbon:0
}
let current=0,spin=false,drag=null,renderer,pack,nodes=[],requested=false
const scene=new T.Scene(),group=new T.Group(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,80)
camera.position.set(0,4.7,12);camera.lookAt(0,.1,0);camera.updateMatrixWorld()
const sun=new T.DirectionalLight(0xfff5e7,2.1),rim=new T.DirectionalLight(0xfffaff,1.3)
sun.position.set(-4,8,6);rim.position.set(4,4,-5)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:1,far:22})
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018;sun.shadow.bias=-.0003
scene.add(group,sun,rim,new T.HemisphereLight(0xfff9f8,0xffe6ea,1.85))
group.add(greens())
const marker=document.createElement("span")
marker.className="selection"
host.append(marker)
function mark(){
  const p=nodes[current].head.localToWorld(new T.Vector3(0,.35,0)).project(camera)
  marker.style.left=(p.x+1)*50+"%"
  marker.style.top=(1-p.y)*50+"%"
}
try{
  renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  host.append(renderer.domElement)
  new ResizeObserver(()=>{
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    const y=Math.max(4.12,3.38*h/w)
    Object.assign(camera,{top:y,bottom:-y,left:-y*w/h,right:y*w/h})
    camera.updateProjectionMatrix();renderer.setSize(w,h);render()
  }).observe(host)
}catch{host.textContent='برای دیدن مدل، WebGL را در مرورگر فعال کنید.'}

function render(){
  if(requested||!renderer)return
  requested=true
  requestAnimationFrame(()=>{
    requested=false
    if(spin)group.rotation.y+=.008
    renderer.render(scene,camera)
    if(nodes.length)mark()
    if(spin)render()
  })
}
function release(obj){
  obj.removeFromParent()
  obj.traverse(o=>o.geometry?.dispose())
}
function rebuild(){
  nodes.forEach(n=>Object.values(n).forEach(release))
  nodes=design.flowers.map((f,i)=>{
    const node=flower(f,i)
    group.add(...Object.values(node))
    return node
  })
  rewrap()
}
function rewrap(){
  if(pack)release(pack)
  pack=wrapping(design)
  group.add(pack)
  render()
}
const undo=[],redo=[]
const snapshot=()=>JSON.stringify({design,current})
function commit(before){
  if(before!==snapshot()){
    undo.push(before)
    if(undo.length>48)undo.shift()
    redo.length=0
  }
  update()
}
function change(action){
  const before=snapshot()
  action()
  commit(before)
}
function restore(from,to){
  if(!from.length||drag)return
  to.push(snapshot())
  const state=JSON.parse(from.pop())
  current=state.current;design=state.design
  rebuild();update()
}
$('#undo').onclick=()=>restore(undo,redo)
$('#redo').onclick=()=>restore(redo,undo)
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();$(e.shiftKey?'#redo':'#undo').click()
  }
})
function tab(index){
  marker.classList.toggle("visible",index===0)
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===index))
  document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=+p.dataset.panel!==index)
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(+b.dataset.tab))
function choices(id,labels,values){
  const el=$('#'+id)
  labels.forEach((name,i)=>{
    const b=document.createElement('button')
    b.title=name;b.setAttribute('aria-label',name)
    if(values)b.style.backgroundColor=values[i]
    else b.textContent=name
    b.onclick=()=>change(()=>{
      if(id==='colors'){
        const f=design.flowers[current],head=nodes[current].head
        f.c=i;release(head.children[0]);head.add(bloom(f,current))
      }else{
        design[id]=i
        rewrap()
      }
    })
    el.append(b)
  })
}
choices('colors',catalog.colors,colors)
choices('wrap',catalog.papers,papers)
choices('ribbon',catalog.ribbons,ribbons)
choices('paper',catalog.styles)
choices('bow',catalog.bows)
function update(){
  const {flowers,wrap,paper,bow,ribbon}=design,f=flowers[current]
  $('#selected').textContent=catalog.names[f.t]+' • شاخه '+(current+1).toLocaleString('fa')
  $('#height').value=f.y;$('#depth').value=f.z
  for(const [id,index] of Object.entries({colors:f.c,wrap,paper,bow,ribbon})){
    Array.from($('#'+id).children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===index)
      b.disabled=(id==='wrap'&&paper===3)||(id==='ribbon'&&bow===3)
    })
  }
  $('#wrap').previousElementSibling.querySelector('small').textContent=paper===3?'':catalog.papers[wrap]
  $('#ribbon').previousElementSibling.querySelector('small').textContent=bow===3?'':catalog.ribbons[ribbon]
  $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
  $('#remove').disabled=flowers.length===1
  document.querySelectorAll('[data-flower]').forEach(b=>b.disabled=flowers.length>=25)
  $('#sum').textContent=flowers.length.toLocaleString('fa')+' شاخه • '+flowers.reduce((s,f)=>s+prices[f.t],prices.at(-1)).toLocaleString('fa')+' تومان'
  const data=JSON.stringify(design)
  sessionStorage.setItem('bouquet',data)
  if($('#design'))$('#design').value=data
  render()
}
document.querySelectorAll('[data-flower]').forEach(b=>b.onclick=()=>change(()=>{
  if(design.flowers.length>=25)return
  marker.classList.add("visible")
  const t=+b.dataset.flower
  current=design.flowers.length
  const free=Array.from({length:25},(_,i)=>placement(i)).find(p=>design.flowers.every(f=>Math.hypot(f.x-p.x,f.z-p.z,f.y-p.y)>62))
  design.flowers.push({t,c:catalog.defaults[t],...(free||placement(current))})
  rebuild()
}))
$('#remove').onclick=()=>change(()=>{
  if(design.flowers.length===1)return
  design.flowers.splice(current,1);current=Math.min(current,design.flowers.length-1)
  rebuild()
})
$('#tidy').onclick=()=>change(()=>{
  design.flowers.forEach((f,i)=>Object.assign(f,placement(i)))
  rebuild()
})
for(const [id,delta] of [['prev',-1],['next',1]])$('#'+id).onclick=()=>{
  const length=nodes.length
  current=(current+delta+length)%length
  marker.classList.add("visible")
  update()
}
for(const [id,axis] of [['height','y'],['depth','z']]){
  let before
  $('#'+id).oninput=e=>{
    before??=snapshot()
    const f=design.flowers[current]
    f[axis]=+e.target.value;positionFlower(nodes[current],f,current)
    update()
  }
  $('#'+id).onchange=()=>{if(before)commit(before);before=null}
}
function rotate(enabled){spin=enabled;$('#rotate').setAttribute('aria-pressed',spin);render()}
$('#rotate').onclick=()=>rotate(!spin)
function zoom(value){
  camera.zoom=clamp(value,.75,2.3)
  camera.updateProjectionMatrix();render()
}
$('#closer').onclick=()=>zoom(camera.zoom*1.2)
$('#farther').onclick=()=>zoom(camera.zoom/1.2)
$('#fit').onclick=()=>{rotate(false);group.rotation.set(0,0,0);zoom(1)}
const ray=new T.Raycaster()
function pointer(e){
  const b=host.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},camera)
  return ray.ray
}
function pick(e){
  pointer(e)
  group.updateMatrixWorld(true)
  const hit=ray.intersectObjects([...nodes.map(n=>n.head),pack],true)[0]
  return hit?nodes.findIndex(n=>n.head===hit.object.parent):-1
}
host.onpointerdown=e=>{
  if(drag||e.button!==0)return
  rotate(false)
  const index=pick(e)
  host.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,index,x:e.clientX,y:e.clientY,rotation:group.rotation.clone()}
  if(index<0)marker.classList.remove("visible")
  if(index>=0){
    current=index;tab(0);update()
    const head=nodes[index].head.getWorldPosition(new T.Vector3())
    drag.before=snapshot()
    // Intersect a screen-parallel plane at the picked bloom's depth. Retain the grab offset.
    drag.plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),head)
    drag.offset=head.sub(pointer(e).intersectPlane(drag.plane,new T.Vector3()))
  }
  host.style.cursor='grabbing'
}
host.onpointermove=e=>{
  if(!drag){if(e.pointerType==='mouse')host.style.cursor=pick(e)>=0?'move':'grab';return}
  if(e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(drag.index<0){
    group.rotation.y=drag.rotation.y+dx*.012
    group.rotation.x=clamp(drag.rotation.x+dy*.01,-.55,1.16)
  }else{
    const pos=pointer(e).intersectPlane(drag.plane,new T.Vector3()).add(drag.offset)
    group.worldToLocal(pos).multiplyScalar(100)
    const f=design.flowers[drag.index]
    f.x=clamp(Math.round(pos.x),-237,237)
    f.z=clamp(Math.round(pos.z),-237,237)
    f.y=clamp(Math.round(pos.y),85,300)
    positionFlower(nodes[drag.index],f,drag.index)
    $('#height').value=f.y;$('#depth').value=f.z
  }
  render()
}
function end(e){
  if(!drag||drag.id!==e.pointerId)return
  if(drag.before)commit(drag.before)
  drag=null;host.style.cursor='grab'
}
host.onlostpointercapture=host.onpointerup=host.onpointercancel=end
rebuild();update()


const search=$('#variety-search')
const options=document.querySelectorAll('[data-flower]')
const empty=document.createElement('small')
empty.textContent='گلی با این نام پیدا نشد.'
empty.hidden=true
$('.options').append(empty)
const normalized=s=>s.replace(/[\s‌]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/آ/g,'ا')
options.forEach((b,i)=>b.title=catalog.names[i]+' • '+prices[i].toLocaleString('fa')+' تومان')
search.oninput=()=>{
  let found=0
  options.forEach((b,i)=>{
    b.hidden=!normalized(catalog.names[i]).includes(normalized(search.value))
    if(!b.hidden)found++
  })
  empty.hidden=found>0
  $('.options').scrollTop=0
}
