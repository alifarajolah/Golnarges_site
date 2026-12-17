const $=s=>document.querySelector(s)
$('#menu')?.addEventListener('click',()=>$('nav').classList.toggle('open'))
$('#search')?.addEventListener('click',()=>{$('#find').hidden=!$('#find').hidden;$('#find input').focus()})
$('#print')?.addEventListener('click',()=>window.print())
$('#back')?.addEventListener('click',()=>history.back())
let slide=0
if($('.hero')){
const slides=[[$('.copy').innerHTML,'hero'],['<div class="eyebrow">کارگاه گل نرگس</div><h1>گل‌ها رو تو بچین</h1><p>رنگ و جای هر شاخه رو خودت انتخاب کن.</p><a class="btn" href="/studio">طراحی سه‌بعدی ←</a>','1'],['<div class="eyebrow">مجله گل</div><h1>گل‌هات تازه بمونن</h1><p>رازهای نگهداری گل‌های شاخه‌بریده</p><a class="btn" href="/journal">خواندن مجله ←</a>','2']]
function show(i){slide=(i+3)%3;$('.copy').innerHTML=slides[slide][0];$('.hero').dataset.n=slide;document.querySelectorAll('.slide i').forEach((el,j)=>el.classList.toggle('on',j===slide))}
show(0)
document.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>show(slide+Number(b.dataset.slide)))
}
document.querySelectorAll('form').forEach(f=>f.onsubmit=e=>{
if(f.action.includes('/delete/')&&!confirm('حذف شود؟'))e.preventDefault()
const file=f.querySelector('[type=file]')?.files[0]
if(!file)return
e.preventDefault()
if(file.size>5000000)return alert('عکس باید کمتر از ۵ مگابایت باشد')
const reader=new FileReader()
reader.onload=()=>{f.elements.photo.value=reader.result;f.submit()}
reader.readAsDataURL(file)
})
if(location.pathname==='/orders')setInterval(async()=>{
if(document.hidden)return
const res=await fetch('/orders')
if(res.ok&&new DOMParser().parseFromString(await res.text(),'text/html').querySelector('main')?.textContent!==$('main').textContent)location.reload()
},20000)
