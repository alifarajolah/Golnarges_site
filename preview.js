// Export anonymous sample pages only, never the live database or user uploads.
const fs=require('node:fs'),path=require('node:path')
const root='work/pages',prefix='/Golnarges_site'
Object.assign(process.env,{PORT:'3237',NODE_ENV:'test',DB_PATH:':memory:',ADMIN_PASSWORD:require('crypto').randomUUID(),SITE_URL:'https://alifarajolah.github.io'+prefix})
const server=require('./server')
function write(file,contents){
  const dest=path.join(root,file)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,contents)
}
async function build(){
  for(const name of fs.readdirSync('public')){
    if(!/^(?:\d+|hero|journal-[a-z]+)\.webp$|\.(?:svg|js|css|woff2|ttf)$/.test(name))continue
    const file='public/'+name
    write(name,/\.(js|css)$/.test(name)?fs.readFileSync(file,'utf8').replaceAll('url(/','url('+prefix+'/').replaceAll("from '/three/","from '"+prefix+"/three/"):fs.readFileSync(file))
  }
  for(const name of ['three.module.js','three.core.js'])write('three/'+name,fs.readFileSync('node_modules/three/build/'+name))
  write('three/LICENSE',fs.readFileSync('node_modules/three/LICENSE'))
  write('.nojekyll','')
  const get=async p=>{const r=await fetch('http://127.0.0.1:3237'+p);if(!r.ok)throw Error(p);return r.text()}
  const paths=Array.from((await get('/sitemap.xml')).matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]).pathname.slice(prefix.length))
  for(const p of paths){
    const html=(await get(p)).replace('content="index,follow"','content="noindex,nofollow"')
    .replace(/<a aria-label="حساب من".*?<\/small><\/a>/s,'')
    .replace('<a href="/orders">پیگیری سفارش</a>','')
    .replace(/<a class="btn" href="\/login[^"]*">ورود و خرید<\/a>/g,'<a class="btn" href="/shop">مشاهده گل‌ها</a>')
    .replace('<main>','<main><div style="background:#fff5f7;text-align:center;padding:5px;font-size:13px">نسخه نمایشی گل نرگس · ثبت سفارش غیرفعال است</div>')
    .replace('شماره تماس هنوز ثبت نشده است','گل نرگس')
    .replace(/(src|href|action)="\/([^"]*)"/g,(_,attr,file)=>attr+'="'+prefix+'/'+file+(/^(shop|journal|studio|about)(\/\d+)?$/.test(file)?'/':'')+'"')
    .replace('</body>','<script src="'+prefix+'/demo.js"></script></body>')
    write(p.slice(1)+'/index.html',html)
  }
  write('demo.js',`if(location.pathname.endsWith('/shop/')){
  const q=new URLSearchParams(location.search).get('q')
  if(q){
    const cards=[...document.querySelectorAll('.card')]
    cards.forEach(c=>c.hidden=!(c.textContent+c.querySelector('img').alt).includes(q))
    if(cards.every(c=>c.hidden))document.querySelector('.grid').textContent='گلی پیدا نشد.'
  }
}`)
  console.log(paths.length+' pages')
}
server.on('listening',()=>build().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()))
