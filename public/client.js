const $=s=>document.querySelector(s)
$('#menu')?.addEventListener('click',()=>$('nav').classList.toggle('open'))
$('#search')?.addEventListener('click',()=>{$('#find').hidden=!$('#find').hidden;$('#find input').focus()})
$('#print')?.addEventListener('click',()=>window.print())
$('#back')?.addEventListener('click',()=>history.back())
let slide=0
if($('.hero')){
const slides=[[$('.copy').innerHTML,'hero'],['<div class="eyebrow">کارگاه گل نرگس</div><h1>انتخاب شاخه‌ها</h1><p>تنظیم رنگ، کاغذ و روبان</p><a class="btn" href="/studio">طراحی سه‌بعدی ←</a>','1'],['<div class="eyebrow">مجله گل</div><h1>نگهداری گل</h1><p>تعویض آب و کوتاه کردن ساقه‌ها</p><a class="btn" href="/journal">مشاهده مقاله‌ها ←</a>','2']]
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

const auth=$('#auth')
if(auth){
  const showError=(key,message)=>{
    const error=document.getElementById('error-'+key)
    if(error)error.textContent=message
    auth.elements.namedItem(key)?.setAttribute('aria-invalid',String(!!message))
  }
  auth.addEventListener('input',e=>{
    showError(e.target.name,'')
    if(e.target.name==='phone'&&auth.elements.mode.value!=='register')showError('password','')
    showError('form','')
  })
  const pass=auth.elements.password,toggle=$('#show-pass'),submit=auth.querySelector('[type=submit]')
  function visible(on){
    pass.type=on?'text':'password'
    toggle.setAttribute('aria-pressed',String(on))
    toggle.setAttribute('aria-label',on?'پنهان کردن رمز عبور':'نمایش رمز عبور')
  }
  toggle.onclick=()=>visible(pass.type==='password')
  const resetErrors=()=>['name','phone','password','form'].forEach(k=>showError(k,''))
  function changeMode(mode){
    const signup=mode==='register'
    if(auth.elements.mode.value===mode)return
    auth.elements.mode.value=mode
    document.querySelectorAll('.modes a').forEach(el=>el.setAttribute('aria-current',String(el.dataset.mode===mode)))
    $('#row-name').hidden=!signup
    auth.elements.namedItem('name').disabled=!signup
    auth.elements.namedItem('name').required=signup
    pass.autocomplete=signup?'new-password':'current-password'
    pass.value=''
    $('#password-help').classList.remove('met')
    visible(false)
    $('#password-help').hidden=!signup
    submit.textContent=signup?'ساخت حساب':'ورود'
    resetErrors()
  }
  if($('.modes')){
    document.querySelectorAll('.modes a').forEach(link=>link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey)return
      e.preventDefault()
      if(submit.disabled||link.dataset.mode===auth.elements.mode.value)return
      history.replaceState(null,'',link.href)
      changeMode(link.dataset.mode)
    })
    pass.oninput=()=>$('#password-help').classList.toggle('met',pass.value.length>=8)
  }
  auth.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled)return
    submit.disabled=true
    auth.setAttribute('aria-busy','true')
    resetErrors()
    try{
      const response=await fetch('/login',{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams(new FormData(auth))})
      const {url,errors}=await response.json()
      if(response.ok&&url){location.replace(url);return}
      for(const [key,message] of Object.entries(errors))showError(key,message)
      auth.querySelector('[aria-invalid=true]')?.focus()
    }catch{showError('form','ارتباط با فروشگاه برقرار نشد. دوباره امتحان کنید.')}
    submit.disabled=false
    auth.setAttribute('aria-busy','false')
  }
}

if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const reveal=new IntersectionObserver(entries=>{
    for(const item of entries){
      if(!item.isIntersecting)continue
      const el=item.target
      reveal.unobserve(el)
      el.animate([{opacity:.78,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,delay:el.matches('.card')?Array.from(el.parentNode.children).indexOf(el)%4*60:0,easing:'cubic-bezier(.18,.75,.32,1)'})
    }
  })
  document.querySelectorAll('.card,.banner,.story h2,.heading h2').forEach(el=>reveal.observe(el))
  document.querySelectorAll('[data-slide]').forEach(btn=>btn.addEventListener('click',()=>{
    $('.copy').animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:490,easing:'ease-out'})
  }))
  const hero=$('.hero')
  if(hero&&matchMedia('(pointer:fine)').matches){
    hero.addEventListener('pointermove',e=>{
      const b=hero.getBoundingClientRect()
      hero.style.setProperty('--drift',((e.clientX-b.left)/b.width-.5)*46+'px')
    })
    hero.onpointerleave=()=>hero.style.setProperty('--drift','0px')
  }
}



