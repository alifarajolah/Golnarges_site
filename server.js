const express=require('express'),app=express(),fs=require('fs'),crypto=require('crypto'),sharp=require('sharp')
const {DatabaseSync}=require('node:sqlite')
const env=process.env,prod=env.NODE_ENV==='production',port=Number(env.PORT||3010),base=env.SITE_URL||'http://localhost:'+port
if(!prod&&!env.ADMIN_PASSWORD&&!fs.existsSync('.admin-local'))fs.writeFileSync('.admin-local',crypto.randomBytes(14).toString('hex'),{mode:0o600,flag:'wx'})
const pass=env.ADMIN_PASSWORD||(prod?'':fs.readFileSync('.admin-local','utf8').trim())
if(prod&&(!/^https:\/\/[^/]+$/.test(base)||pass.length<12))throw Error('Set SITE_URL (https, no trailing slash) and ADMIN_PASSWORD (12+ characters)')
const db=new DatabaseSync(env.DB_PATH||'shop.sqlite')
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(phone TEXT PRIMARY KEY,name TEXT,hash TEXT,cart TEXT DEFAULT '[]');
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,phone TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,title TEXT,description TEXT,body TEXT,image TEXT,price INTEGER,stock INTEGER,updated TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,phone TEXT,recipient TEXT,address TEXT,created INTEGER,eta TEXT,status INTEGER,items TEXT,adjust INTEGER,note TEXT,revision INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS rates(id INTEGER PRIMARY KEY,rose INTEGER,tulip INTEGER,narcissus INTEGER,wrap INTEGER);
INSERT OR IGNORE INTO rates VALUES(1,95000,75000,45000,80000);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,about TEXT,phone TEXT,address TEXT);
INSERT OR IGNORE INTO settings VALUES(1,'در گل نرگس، هر دسته‌گل را با شاخه‌هایی که انتخاب می‌کنید، برای شما می‌چینیم.','','');`)
const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a)
const insert='INSERT INTO content(kind,title,description,body,image,price,stock,updated) VALUES(?,?,?,?,?,?,?,?)'
if(!get("SELECT * FROM sqlite_sequence WHERE name='content'")){
;['رز مخملی','لاله صورتی','نرگس شیراز','باکس یاس'].forEach((t,i)=>run(insert,'shop',t,['دسته‌گل رز قرمز با کاغذ مشکی','لاله‌های صورتی با بسته‌بندی روشن','نرگس سفید و معطر در گلدان سرامیکی','ترکیب لیسیانتوس بنفش و رز سفید در باکس'][i],'','/'+i+'.webp',[1490000,980000,690000,1650000][i],12,new Date().toISOString()))
run(insert,'journal','چطور گل نرگس را تازه نگه داریم؟','از کوتاه کردن ساقه تا انتخاب جای مناسب برای گلدان.','گلدان را بشویید و با آب خنک پر کنید. برگ‌هایی را که زیر سطح آب قرار می‌گیرند جدا کنید.\n\n## آب گلدان\nهر روز آب را عوض کنید. اگر انتهای ساقه نرم شده است، کمی از آن را با قیچی تمیز ببرید.\n\n## جای گلدان\nگل را دور از گرمای شوفاژ و نور مستقیم بگذارید. برای ترکیب با گل‌های دیگر، نرگس تازه بریده را ابتدا چند ساعت جدا در آب بگذارید.','/2.webp',0,0,new Date().toISOString())
run(insert,'journal','برای تولد چه گلی انتخاب کنیم؟','سه پیشنهاد برای هدیه‌ای هماهنگ با سلیقه عزیزانتان.','از رنگ مورد علاقه او شروع کنید. لاله صورتی برای کسی که چیدمان ساده دوست دارد انتخاب خوبی است.\n\n## هدیه برای محل کار\nاگر روی میز فضای کمی هست، یک باکس کوچک انتخاب کنید که به گلدان جدا نیاز ندارد.\n\n## یک یادداشت کوتاه\nیک خاطره مشترک را در یک جمله بنویسید و همراه رزهای قرمز بفرستید.','/1.webp',0,0,new Date().toISOString())
}
const journal=require('./journal')
journal.install({db,get,run,insert})
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const fa=v=>Number(v).toLocaleString('fa-IR'),money=v=>fa(v)+' تومان',total=items=>items.reduce((s,i)=>s+i.price*i.qty,0)
const icon=n=>fs.readFileSync('node_modules/lucide-static/icons/'+n+'.svg','utf8').replace('stroke-width="2"','stroke-width="1.6"')
require('./flowers').install({db,get,run,insert})
const rates=()=>{
  const {rose,tulip,narcissus,wrap}=get('SELECT * FROM rates')
  return [rose,tulip,narcissus,...all('SELECT price FROM extra_flowers ORDER BY id').map(f=>f.price),wrap]
}
const stages=['ثبت سفارش','آماده‌سازی','تحویل به پیک','در مسیر','تحویل شد']
const names=require('./studio-view').catalog.names
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c')
const rand=()=>crypto.randomBytes(32).toString('hex')
const check=(v,m='اطلاعات واردشده معتبر نیست')=>{if(!v)throw Object.assign(Error(m),{status:400})}
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).trim()
const number=(v,min=0,max=1e9)=>{check(/^[-]?\d+$/.test(digits(v))&&+digits(v)>=min&&+digits(v)<=max);return +digits(v)}
const field=(key,label,val='',extra='required')=>`<label>${label}<input name="${key}" value="${esc(val)}" ${extra}></label>`
const area=(key,label,val='',attr='required')=>`<label>${label}<textarea name="${key}" ${attr}>${esc(val)}</textarea></label>`
const form=(action,body,text)=>`<form method="post" action="${action}">${body}<button>${text}</button></form>`
app.disable('x-powered-by')
app.use(express.static('public',{index:false}),express.urlencoded({extended:false,limit:'9mb'}))
app.use('/three',express.static('node_modules/three/build'))
app.use((q,r,next)=>{
r.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"})
if(q.path.startsWith('/saleh_admin')||q.path.startsWith('/invoice/'))r.set('X-Robots-Tag','noindex, nofollow')
if(q.method==='POST'&&(!q.headers.origin||![base,...prod?[]:['http://127.0.0.1:'+port]].includes(q.headers.origin)))return r.sendStatus(403)
q.token=q.headers.cookie?.match(/(?:^|; )sid=(\w+)/)?.[1]||''
q.phone=get('SELECT phone FROM sessions WHERE token=? AND expires>?',q.token,Date.now())?.phone
q.admin=q.phone==='admin'
q.user=get('SELECT * FROM users WHERE phone=?',q.phone||'')
q.cart=JSON.parse(q.user?.cart||'[]')
q.settings=get('SELECT * FROM settings')
next()
})
const nav=[['/','خانه'],['/shop','فروشگاه'],['/studio','دسته‌گل سه‌بعدی'],['/journal','مجله گل'],['/about','درباره ما']]
const brand='<a class="brand" href="/"><img src="/logo.svg" alt="">گل نرگس</a>'
function page(q,r,title,body,desc='خرید گل از گل نرگس، طراحی دسته‌گل سه‌بعدی و پیگیری سفارش تا لحظه تحویل.',schema=null,img='/hero.webp'){
const path=q.originalUrl.split('?')[0]
const url=base+path,menu=nav.map(([href,t])=>`<a href="${href}" class="${path===href?'active':''}">${t}</a>`).join('')
const pub=nav.some(([p])=>path===p)||schema
r.send(`<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | گل نرگس</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="${pub&&!q.query.q&&r.statusCode===200?'index,follow':'noindex,nofollow'}"><link rel="canonical" href="${esc(url)}"><meta property="og:image" content="${base+img}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${path==='/'?'<link rel="preload" as="image" href="/hero.webp" fetchpriority="high">':''}<link rel="icon" href="/logo.svg"><link rel="stylesheet" href="/style.css"><script defer src="/client.js"></script>
<script type="application/ld+json">${json({'@context':'https://schema.org',...schema||{'@type':'Florist',name:'گل نرگس',url:base,image:base+img,telephone:q.settings.phone||undefined,address:q.settings.address||undefined}})}</script></head><body>
<header><div class="bar"><button class="plain mobile" id="menu" aria-label="فهرست">${icon('menu')}</button>${brand}<nav>${menu}</nav><div class="tools"><button class="plain" id="search" aria-label="جستجو">${icon('search')}</button><a aria-label="حساب من" href="${q.admin?'/saleh_admin':q.user?'/orders':'/login'}">${icon('user-round')}</a><a class="bag" aria-label="سبد خرید" href="/cart">${icon('shopping-bag')}<small>${fa(q.cart.reduce((s,i)=>s+i.qty,0))}</small></a></div></div>
<form hidden id="find" action="/shop"><input name="q" placeholder="نام گل را بنویسید…" required><button>جستجو</button></form></header>
<main>${body}</main><footer><div class="bar">${brand}<div class="links">${menu}<a href="/orders">پیگیری سفارش</a></div>${contact(q)}</div></footer></body></html>`)
}
function contact(q){return q.settings.phone?`<a dir="ltr" href="tel:${esc(q.settings.phone)}">${esc(q.settings.phone)}</a>`:''}
const list=k=>all('SELECT * FROM content WHERE kind=? ORDER BY id',k)
function cards(rows){return '<div class="grid">'+rows.map(p=>`<a class="card ${p.kind}" href="/${p.kind}/${p.id}"><img width="627" height="627" loading="lazy" src="${p.image}" alt="${esc(p.title)}"><div><h3>${esc(p.title)}</h3>${p.kind==='shop'?(p.stock?money(p.price):'ناموجود'):esc(p.description)}</div><span>${icon(p.kind==='shop'?'shopping-bag':'arrow-up-left')}</span></a>`).join('')+'</div>'}
const section=(title,path,body)=>`<section><div class="heading"><h2>${title}</h2><a href="${path}">مشاهده همه ${icon('arrow-left')}</a></div>${body}</section>`
app.get('/',(q,r)=>page(q,r,'خرید گل و سفارش دسته‌گل سه‌بعدی',`<div class="hero"><div class="petals" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="copy"><div class="eyebrow">گل نرگس</div><h1>سفارش آنلاین گل</h1><p>دسته‌گل، باکس گل و طراحی سه‌بعدی</p><div class="actions"><a class="btn" href="/shop">${icon('shopping-bag')} خرید گل</a><a class="btn outline" href="/studio">${icon('box')} ساخت دسته‌گل سه‌بعدی</a></div></div>
<div class="slide"><button aria-label="بعدی" data-slide="1">${icon('chevron-right')}</button><i></i><i></i><i></i><button aria-label="قبلی" data-slide="-1">${icon('chevron-left')}</button></div></div>
${section('گل‌های منتخب','/shop',cards(list('shop').filter(p=>p.stock).slice(0,4)))}
<div class="banner"><h2>طراحی سه‌بعدی دسته‌گل</h2><a class="btn" href="/studio">${icon('box')} شروع طراحی</a></div>
${section('مجله گل','/journal',cards(list('journal').slice(-2).reverse()))}
<section class="center"><h2>درباره گل نرگس</h2><p>${esc(q.settings.about)}</p><a href="/about">ارتباط با ما ←</a></section>`))
app.get('/about',(q,r)=>page(q,r,'درباره ما و تماس',`<section class="narrow center"><img width="100" src="/logo.svg" alt=""><h1>درباره گل نرگس</h1><p>${esc(q.settings.about)}</p><h2>تماس با ما</h2>${contact(q)||'شماره تماس هنوز ثبت نشده است'}<p>${esc(q.settings.address)}</p></section>`,q.settings.about.slice(0,160)))
for(const k of ['shop','journal']){
const shop=k==='shop',title=shop?'خرید گل':'مجله گل'
app.get('/'+k,(q,r)=>{
const rows=list(k).filter(p=>(p.title+p.description).includes(String(q.query.q||'')))
page(q,r,title,`<section><h1>${title}</h1>${rows.length?cards(shop?rows:rows.reverse()):'موردی پیدا نشد'}</section>`,shop?'انتخاب و خرید دسته‌گل، باکس گل و گلدان از گل نرگس':'راهنمای انتخاب گل برای هدیه و نگهداری گل‌های طبیعی')
})
app.get('/'+k+'/:id',(q,r,next)=>{
const p=get('SELECT * FROM content WHERE kind=? AND id=?',k,q.params.id)
if(!p||String(p.id)!==q.params.id)return next()
if(!shop){
  const story=journal.render(p,{get,esc,base,cards,section})
  return page(q,r,p.title,story.html,p.description,story.schema,p.image)
}
page(q,r,p.title,`<section class="detail"><img src="${p.image}" alt="${esc(p.title)}"><article><a href="/${k}">${title} /</a><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>${esc(p.body).split('\n').map(l=>l.startsWith('## ')?'<h2>'+l.slice(3)+'</h2>':'<p>'+l+'</p>').join('')}
${shop?`<h2>${money(p.price)}</h2>${!p.stock?'ناموجود':q.user?form('/add','<input type="hidden" name="id" value="'+p.id+'">','افزودن به سبد خرید'):`<a class="btn" href="/login?next=/shop/${p.id}">ورود و خرید</a>`}`:'<a class="btn" href="/shop">انتخاب گل</a>'}</article></section>`,p.description,{'@type':shop?'Product':'Article',name:p.title,image:base+p.image,description:p.description,...shop?{offers:{'@type':'Offer',priceCurrency:'IRR',price:p.price*10,availability:'https://schema.org/'+(p.stock?'InStock':'OutOfStock'),url:base+q.path}}:{headline:p.title,dateModified:p.updated,author:{'@type':'Organization',name:'گل نرگس'}}},p.image)
})
}
const safeNext=v=>/^\/(shop(\/\d+)?|studio|cart|orders)$/.test(v)?v:'/orders'
function authPage(q,r,mode,fields={},errors={}){
  const admin=mode==='admin',register=mode==='register',next=safeNext(fields.next)
  const title=admin?'مدیریت گل نرگس':'حساب کاربری'
  function input(key,label,attrs,symbol){
    const value=key==='password'?'':esc(fields[key])
    const hidden=key==='name'&&!register
    return `<div class="auth-field" id="row-${key}" ${hidden?'hidden':''}>
      <label for="auth-${key}">${label}</label>
      <div class="input-shell"><span>${icon(symbol)}</span>
        <input id="auth-${key}" name="${key}" ${attrs} value="${value}" ${hidden?'disabled':'required'} aria-invalid="${!!errors[key]}" aria-describedby="error-${key}${key==='password'?' password-help':''}">
        ${key==='password'?`<button class="plain" id="show-pass" type="button" aria-label="نمایش رمز عبور" aria-pressed="false">${icon('eye')}${icon('eye-off')}</button>`:''}
      </div>
      <small class="error" role="alert" id="error-${key}">${esc(errors[key])}</small>
    </div>`
  }
  page(q,r,title,`<section class="account">
    <div class="auth-card"><img class="auth-mark" src="/logo.svg" alt="" width="50" height="56"><h1>${title}</h1>
    ${admin?'':`<div class="modes" aria-label="نوع حساب"><a href="/login?next=${next}" data-mode="login" aria-current="${!register}">ورود</a><a href="/login?mode=register&next=${next}" data-mode="register" aria-current="${register}">ثبت‌نام</a></div>`}
    <form method="post" action="/login" id="auth" novalidate>
    <input type="hidden" name="mode" value="${mode}"><input type="hidden" name="next" value="${next}">
    ${admin?'':input('name','نام و نام خانوادگی','autocomplete="name" maxlength="80"','user-round')}
    ${input('phone',admin?'نام کاربری':'شماره همراه','autocomplete="username" dir="ltr" '+(admin?'':'inputmode="tel" placeholder="0912 345 6789"'),admin?'user-round':'smartphone')}
    ${input('password','رمز عبور','type="password" maxlength="128" dir="ltr" autocomplete="'+(register?'new-password':'current-password')+'"','lock-keyhole')}
    <small id="password-help" ${register?'':'hidden'}>حداقل ۸ کاراکتر</small>
    <small class="error" id="error-form" role="alert">${esc(errors.form)}</small>
    <button type="submit">${register?'ساخت حساب':'ورود'}</button>
    </form></div></section>`)
}

app.get('/login',(q,r)=>authPage(q,r,q.query.mode==='register'?'register':'login',{next:q.query.next}))
const attempts=new Map()
setInterval(()=>{for(const [k,v] of attempts)if(v.end<Date.now())attempts.delete(k)},600000).unref()
app.post('/login',(q,r)=>{
  const mode=['admin','register'].includes(q.body.mode)?q.body.mode:'login',admin=mode==='admin',register=mode==='register'
  const phone=digits(q.body.phone).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[\s-]/g,'').replace(/^(?:\+98|0098)9/,'09')
  const name=typeof q.body.name==='string'?q.body.name.trim():''
  const password=typeof q.body.password==='string'?q.body.password:''
  const errors={},ajax=q.get('Accept')==='application/json'
  const reject=(status=400)=>ajax?r.status(status).json({errors}):authPage(q,r.status(status),mode,{phone,name,next:q.body.next},errors)
  if(admin&&!phone)errors.phone='نام کاربری را وارد کنید.'
  if(!admin&&!/^09\d{9}$/.test(phone))errors.phone='شماره همراه باید ۱۱ رقم باشد و با ۰۹ شروع شود.'
  if(register&&(!name||name.length>80))errors.name='نام و نام خانوادگی را وارد کنید.'
  if(!password.trim())errors.password='رمز عبور را وارد کنید.'
  else if(register&&password.length<8)errors.password='رمز عبور باید حداقل ۸ کاراکتر باشد.'
  else if(password.length>128)errors.password='رمز عبور بیش از حد طولانی است.'
  if(Object.keys(errors).length)return reject()
  const key=q.ip+(admin?'admin':phone),now=Date.now()
  if(!attempts.has(key)||attempts.get(key).end<now)attempts.set(key,{end:now+600000,n:0})
  if(++attempts.get(key).n>10){errors.form='تعداد تلاش‌ها زیاد است. ۱۰ دقیقه دیگر دوباره امتحان کنید.';return reject(429)}
  if(admin){
    if(phone!=='admin'||password!==pass){errors.password='نام کاربری یا رمز عبور درست نیست.';return reject()}
  }else{
    const row=get('SELECT hash FROM users WHERE phone=?',phone)
    if(register&&row){errors.phone='این شماره قبلاً ثبت شده است. گزینه ورود را انتخاب کنید.';return reject()}
    const salt=row?.hash.split(':')[0]||rand()
    const hash=salt+':'+crypto.scryptSync(password,salt,64).toString('hex')
    if(register)run('INSERT INTO users(phone,name,hash) VALUES(?,?,?)',phone,name,hash)
    else if(!row||hash!==row.hash){errors.password='شماره همراه یا رمز عبور درست نیست. اگر حساب ندارید، ثبت‌نام کنید.';return reject()}
  }
  attempts.delete(key)
  const token=rand()
  run('DELETE FROM sessions WHERE expires<? OR token=?',now,q.token)
  run('INSERT INTO sessions VALUES(?,?,?)',token,phone,now+604800000)
  r.cookie('sid',token,{maxAge:604800000,httpOnly:true,sameSite:'lax',secure:prod})
  const url=admin?'/saleh_admin':safeNext(q.body.next)
  return ajax?r.json({url}):r.redirect(303,url)
})

app.post('/logout',(q,r)=>{run('DELETE FROM sessions WHERE token=?',q.token);r.clearCookie('sid').redirect('/')})
const studio=require('./studio-view')
app.get('/studio',(q,r)=>page(q,r,'طراحی دسته‌گل سه‌بعدی',studio.studioView({icon,form,q,rates}),'گل‌ها را با موس یا لمس بچینید، مدل و رنگ کاغذ و روبان را انتخاب کنید و دسته‌گل دلخواهتان را سفارش دهید.'))
const designItem=s=>studio.designItem(s,{rates,check})
app.use(['/cart','/add','/orders','/invoice'],(q,r,next)=>q.user||q.admin&&q.originalUrl.startsWith('/invoice')?next():r.redirect('/login?next='+(q.originalUrl==='/cart'?'/cart':'/orders')))
function save(q,r){run('UPDATE users SET cart=? WHERE phone=?',json(q.cart),q.phone);r.redirect(303,'/cart')}
app.post('/add',(q,r)=>{
check(q.cart.length<50)
if(q.body.design){check(q.body.design.length<5000);q.cart.push(designItem(q.body.design))}
else{
const p=get("SELECT * FROM content WHERE id=? AND kind='shop'",number(q.body.id))
const old=q.cart.find(i=>i.id===p?.id)
check(p&&p.stock>(old?.qty||0),'موجودی کافی نیست')
if(old)old.qty++
else q.cart.push({id:p.id,price:p.price,title:p.title,image:p.image,qty:1})
}
save(q,r)
})
app.post('/cart/change',(q,r)=>{
const index=number(q.body.index,0,q.cart.length-1),i=q.cart[index]
if(q.body.op==='plus'){if(i.id)check(get('SELECT stock FROM content WHERE id=?',i.id)?.stock>i.qty,'موجودی کافی نیست');check(i.qty<100);i.qty++}
else if(q.body.op==='delete'||--i.qty===0)q.cart.splice(index,1)
save(q,r)
})
const lines=(items,cart=false)=>items.map((i,n)=>`<div class="line"><img src="${i.image}" alt=""><div><b>${esc(i.title)} × ${fa(i.qty)}</b><p>${esc(i.details)}</p>${i.design?'<a class="model" href="'+base+'/studio#'+encodeURIComponent(i.design)+'">نمایش مدل سه‌بعدی ←</a><br>':''}${money(i.price*i.qty)}</div>${cart?`<form action="/cart/change" method="post"><input type="hidden" name="index" value="${n}"><button name="op" value="plus">+</button><button name="op" value="minus">−</button><button name="op" value="delete" aria-label="حذف">${icon('trash-2')}</button></form>`:''}</div>`).join('')
app.get('/cart',(q,r)=>page(q,r,'سبد خرید',`<section class="panel"><div class="heading"><h1>سبد خرید</h1><a href="/shop">انتخاب گل ←</a></div>${q.cart.length?lines(q.cart,true)+'<h2>مبلغ کل '+money(total(q.cart))+'</h2>'+form('/orders',field('recipient','نام گیرنده',q.user.name)+area('address','نشانی کامل و شماره تماس گیرنده')+'<b>پرداخت هنگام تحویل</b><small>زمان تقریبی ارسال پس از ثبت سفارش نمایش داده می‌شود.</small>','ثبت سفارش'):'سبد خرید شما خالی است.'}</section>`))
const tehran=ms=>new Date(ms+12600000).toISOString().slice(0,16)
app.post('/orders',(q,r)=>{
const {recipient,address}=q.body
check(q.cart.length&&recipient.trim()&&address.trim())
db.exec('BEGIN IMMEDIATE')
try{
for(const i of q.cart)if(i.design)check(designItem(i.design).price===i.price,'قیمت گل تغییر کرده است. دسته‌گل را دوباره انتخاب کنید.');else if(i.id)check(run('UPDATE content SET stock=stock-? WHERE id=? AND stock>=? AND price=?',i.qty,i.id,i.qty,i.price).changes,'قیمت یا موجودی تغییر کرده است. محصول را حذف و دوباره انتخاب کنید.')
const now=Date.now(),id=run("INSERT INTO orders(phone,recipient,address,created,eta,status,items,adjust,note) VALUES(?,?,?,?,?,0,?,0,'')",q.phone,recipient,address,now,tehran(now+Number(env.DELIVERY_HOURS||4)*3600000),json(q.cart)).lastInsertRowid
run("UPDATE users SET cart='[]' WHERE phone=?",q.phone)
db.exec('COMMIT')
r.redirect(303,'/orders#order'+id)
}catch(e){db.exec('ROLLBACK');throw e}
})
const date=d=>new Date(d).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'medium',timeStyle:'short'})
function invoice(o){
const items=JSON.parse(o.items)
return `<h2>فاکتور گل نرگس • ${fa(o.id)}</h2><small>نسخه ${fa(o.revision)} — ${date(o.created)}</small><p>${esc(o.recipient)} | ${esc(o.phone)}<br>${esc(o.address)}</p>${lines(items)}${o.adjust?'اصلاح مبلغ '+money(o.adjust):''}<p>${esc(o.note)}</p><h2>قابل پرداخت هنگام تحویل • ${money(total(items)+o.adjust)}</h2>`
}
function order(o,admin){
return `<div class="order" id="order${o.id}"><div class="heading"><h3>سفارش ${fa(o.id)} • ${stages[o.status]}</h3><a href="/invoice/${o.id}?download=1">دانلود فاکتور ${icon('download')}</a></div>
<p>${o.status===4?'زمان تحویل':'رسیدن تقریبی'} • ${date(o.eta+':00+03:30')}</p><div class="track">${stages.map((s,i)=>`<span class="${i<=o.status?'done':''}">${s}</span>`).join('')}</div>
${invoice(o)}<a href="/invoice/${o.id}">چاپ / ذخیره PDF</a>
${admin?'<details><summary>ویرایش و ارسال به حساب مشتری</summary>'+form('/saleh_admin/order/'+o.id,`<label>مرحله<select name="status">${stages.map((s,i)=>`<option value="${i}" ${i===o.status?'selected':''}>${s}</option>`).join('')}</select></label>`+field('eta','زمان تحویل به وقت تهران',o.eta,'type="datetime-local" required')+field('recipient','گیرنده',o.recipient)+area('address','نشانی',o.address)+field('adjust','اصلاح مبلغ به تومان (تخفیف با منفی)',o.adjust,'type="number" required')+area('note','توضیحات فاکتور',o.note,''),'ذخیره و ارسال به حساب مشتری')+'</details>':''}</div>`
}
app.get('/orders',(q,r)=>page(q,r,'سفارش‌های من',`<section class="panel"><div class="heading"><h1>سفارش‌های ${esc(q.user.name)}</h1>${form('/logout','','خروج')}</div>${all('SELECT * FROM orders WHERE phone=? ORDER BY id DESC',q.phone).map(o=>order(o,false)).join('')||'<a class="btn" href="/shop">انتخاب گل</a>'}</section>`))
app.get('/invoice/:id',(q,r)=>{
const o=get('SELECT * FROM orders WHERE id=?',q.params.id)
if(!o||!q.admin&&q.phone!==o.phone)return r.sendStatus(404)
if(q.query.download)r.attachment('invoice-'+o.id+'.html')
r.type('html').send(`<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8"><title>فاکتور ${o.id}</title><style>body{font:16px/2 Tahoma;margin:5% auto;max-width:720px}img{display:none}.line{border-block:1px solid #ddd}@media print{button{display:none}}</style>${invoice(o)}${q.query.download?'':'<button id="print">چاپ یا ذخیره PDF</button><script src="/client.js"></script>'}</html>`)
})
function editor(k,p={}){
const shop=k==='shop'
return `<details><summary>${esc(p.title)||'+ '+(shop?'محصول جدید':'مقاله جدید')}</summary>`+form('/saleh_admin/content',`<input type="hidden" name="id" value="${p.id||0}"><input type="hidden" name="kind" value="${k}">`+field('title','عنوان',p.title,'required maxlength="75"')+area('description','توضیح کوتاه برای جستجو',p.description,'required maxlength="165"')+area('body','متن (تیتر با ## و فاصله، لینک محصول مانند [رز مخملی](/shop/1))',p.body,shop?'':'required')+`<label>عکس <input type="file" accept="image/png,image/jpeg,image/webp"><input type="hidden" name="photo"></label>`+(shop?field('price','قیمت تومان',p.price,'required type="number" min="1"')+field('stock','موجودی',p.stock,'required type="number" min="0"'):''),'ذخیره و انتشار')+(p.id?form('/saleh_admin/delete/'+p.id,'','حذف'):'')+'</details>'
}
app.use('/saleh_admin',(q,r,next)=>q.admin?next():authPage(q,r,'admin'))
app.get('/saleh_admin',(q,r)=>{
const orders=all('SELECT * FROM orders ORDER BY id DESC'),s=q.settings
page(q,r,'مدیریت',`<section class="panel"><div class="heading"><h1>مدیریت گل نرگس</h1>${form('/logout','','خروج')}</div>
<div class="links"><a href="#shop">محصولات</a><a href="#journal">مقالات</a><a href="#settings">درباره ما</a><a href="#report">گزارش خرید</a></div>
${['shop','journal'].map(k=>`<h2 id="${k}">${k==='shop'?'محصولات':'مقالات'}</h2>`+editor(k)+list(k).map(p=>editor(k,p)).join('')).join('')}
<details><summary>قیمت طراحی سه‌بعدی (تومان)</summary>${form('/saleh_admin/rates',rates().map((p,i)=>field('p'+i,[...names,'بسته‌بندی'][i],p,'type="number" min="1" required')).join(''),'ذخیره قیمت‌ها')}</details><details id="settings"><summary>درباره ما و تماس</summary>${form('/saleh_admin/settings',area('about','درباره ما',s.about)+field('phone','تلفن',s.phone)+field('address','نشانی',s.address),'ذخیره')}</details>
<h2 id="report">گزارش خرید</h2><p>${fa(orders.length)} سفارش • جمع فاکتورها ${money(orders.reduce((s,o)=>s+total(JSON.parse(o.items))+o.adjust,0))}</p>${orders.map(o=>order(o,true)).join('')}</section>`)
})
app.post('/saleh_admin/rates',(q,r)=>{
const values=Array.from({length:names.length+1},(_,i)=>number(q.body['p'+i],1,10000000))
db.exec('BEGIN IMMEDIATE')
try{
  run('UPDATE rates SET rose=?,tulip=?,narcissus=?,wrap=?',values[0],values[1],values[2],values.at(-1))
  for(let i=3;i<names.length;i++)run('UPDATE extra_flowers SET price=? WHERE id=?',values[i],i)
  db.exec('COMMIT')
}catch(error){db.exec('ROLLBACK');throw error}
r.redirect('/saleh_admin')
})
app.post('/saleh_admin/settings',(q,r)=>{
const {about,phone,address}=q.body
run('UPDATE settings SET about=?,phone=?,address=?',about,phone,address)
r.redirect('/saleh_admin#settings')
})
app.post('/saleh_admin/content',async(q,r)=>{
const {title,description,kind,body,photo}=q.body,id=number(q.body.id),shop=kind==='shop'
check((shop||kind==='journal'&&body.trim())&&title.trim()&&description.trim()&&description.length<=165&&title.length<=75)
check(!get('SELECT id FROM content WHERE title=? AND id<>?',title.trim(),id),'عنوان تکراری است')
let image=get('SELECT image FROM content WHERE id=?',id)?.image||'/hero.webp'
if(photo){
image='/'+rand()+'.webp'
const buf=await sharp(Buffer.from(photo.split(',')[1],'base64'),{limitInputPixels:30000000}).rotate().resize(1000,1000,{fit:'cover'}).webp().toBuffer();fs.writeFileSync('public'+image,buf);if(env.NODE_ENV==='test'&&env.DB_PATH===':memory:')process.once('exit',()=>fs.unlinkSync('public'+image))
}
const args=[kind,title.trim(),description,body,image,shop?number(q.body.price,1):0,shop?number(q.body.stock):0,new Date().toISOString()]
if(id)run('UPDATE content SET kind=?,title=?,description=?,body=?,image=?,price=?,stock=?,updated=? WHERE id=?',...args,id)
else run(insert,...args)
r.redirect('/saleh_admin#'+kind)
})
app.post('/saleh_admin/delete/:id',(q,r)=>{run('DELETE FROM content WHERE id=?',q.params.id);r.redirect('/saleh_admin')})
app.post('/saleh_admin/order/:id',(q,r)=>{
const {eta,recipient,address,note}=q.body,adjust=number(q.body.adjust,-1e9),o=get('SELECT * FROM orders WHERE id=?',q.params.id)
check(o&&total(JSON.parse(o.items))+adjust>=0&&Number.isFinite(Date.parse(eta+':00+03:30')))
run('UPDATE orders SET status=?,eta=?,recipient=?,address=?,adjust=?,note=?,revision=revision+1 WHERE id=?',number(q.body.status,0,4),eta,recipient,address,adjust,note,o.id)
r.redirect('/saleh_admin#order'+o.id)
})
app.get('/robots.txt',(q,r)=>r.type('text').send('User-agent: *\nDisallow: /saleh_admin\nDisallow: /invoice/\nSitemap: '+base+'/sitemap.xml'))
app.get('/sitemap.xml',(q,r)=>r.type('xml').send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...nav.map(n=>n[0]),...all('SELECT kind,id FROM content').map(p=>'/'+p.kind+'/'+p.id)].map(path=>'<url><loc>'+esc(base+path)+'</loc></url>').join('')+'</urlset>'))
app.use((q,r)=>page(q,r.status(404),'پیدا نشد','<section>صفحه پیدا نشد. <a href="/">خانه</a></section>'))
app.use((e,q,r,next)=>{if(!e.status)console.error(e);page(q,r.status(e.status||500),'خطا','<section><h2>'+esc(e.status===400?e.message:'درخواست انجام نشد')+'</h2><button id="back">بازگشت</button></section>')})
module.exports=app.listen(port,prod?'0.0.0.0':'127.0.0.1',()=>console.log(base))










