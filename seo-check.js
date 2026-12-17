const assert=require('node:assert/strict')
const base=new URL(process.argv[2]||'http://127.0.0.1:3010').origin
async function read(path){
  const res=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(15000)})
  assert.equal(res.status,200,path+' HTTP '+res.status)
  return res.text()
}
async function check(){
  const xml=await read('/sitemap.xml'),robots=await read('/robots.txt')
  const pages=Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]))
  assert(pages.length>=5,'Incomplete sitemap')
  const origin=base==='http://127.0.0.1:3010'?'http://localhost:3010':base
  assert(robots.includes('Sitemap: '+origin+'/sitemap.xml'),'Check SITE_URL or robots.txt')
  const titles=new Set(),urls=new Set()
  for(const url of pages){
    assert.equal(url.origin,origin)
    assert(!urls.has(url.href),'Duplicate URL '+url.href)
    urls.add(url.href)
    const path=url.pathname
    assert(/^\/(shop(\/\d+)?|journal(\/\d+)?|studio|about)?$/.test(path),'Unexpected path '+path)
    const html=await read(path)
    const title=html.match(/<title>(.+?)<\/title>/)?.[1]
    assert(title&&!titles.has(title),'Missing or duplicate title '+path)
    titles.add(title)
    assert(html.includes('rel="canonical" href="'+url.href+'"'),path+' canonical')
    assert(html.includes('name="robots" content="index,follow"'),path+' robots')
    assert(/name="description" content="[^"]+"/.test(html),path+' description')
    assert.equal((html.match(/<h1[ >]/g)||[]).length,1,path+' H1')
    const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
    if(path.startsWith('/shop/')){
      assert.equal(data['@type'],'Product')
      assert(data.offers.priceCurrency==='IRR'&&data.offers.price>0&&data.offers.availability)
    }
    if(path.startsWith('/journal/'))assert(data['@type']==='Article'&&data.headline&&data.dateModified)
    console.log('OK',path,data['@type'])
  }
  for(const path of ['/login','/saleh_admin','/shop?q=rose']){
    assert((await read(path)).includes('content="noindex,nofollow"'),path+' noindex')
  }
  console.log(pages.length+' public pages, robots and private metadata OK')
}
check().catch(err=>{console.error(err.message);process.exitCode=1})
