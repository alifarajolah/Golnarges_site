const fs=require('node:fs')
const sources={
  roses:['راهنمای نمادهای رنگ رز در تله‌فلورا','https://international.teleflora.com/floral-facts/rose-color-meaning'],
  care:['راهنمای مراقبت از گل‌های شاخه‌بریده دانشگاه ایالتی می‌سی‌سی‌پی','https://extension.msstate.edu/publications/mississippi-grown-cut-flowers-care-guide']
}
const articles=fs.readFileSync(__dirname+'/journal.md','utf8').replaceAll('\r','').trim().split(/^# /m).slice(1).map(block=>{
  const [title,key,alt,description,...lines]=block.trim().split('\n')
  return {title,key,alt,description,body:lines.join('\n').trim(),image:'/journal-'+key+'.webp'}
})
function install({db,get,run,insert}){
  db.exec('CREATE TABLE IF NOT EXISTS journal_import(key TEXT PRIMARY KEY,id INTEGER,published TEXT)')
  if(get('SELECT 1 FROM journal_import LIMIT 1'))return
  const now=new Date().toISOString(),ids=new Map()
  db.exec('BEGIN IMMEDIATE')
  try{
    for(const [index,a] of articles.entries()){
      const prior=index===0&&get("SELECT * FROM content WHERE id=6 AND kind='journal'")
      const replace=prior&&prior.title==='برای تولد چه گلی انتخاب کنیم؟'&&prior.description==='سه پیشنهاد برای هدیه‌ای هماهنگ با سلیقه عزیزانتان.'&&prior.image==='/1.webp'&&prior.body==='از رنگ مورد علاقه او شروع کنید. لاله صورتی برای کسی که چیدمان ساده دوست دارد انتخاب خوبی است.\n\n## هدیه برای محل کار\nاگر روی میز فضای کمی هست، یک باکس کوچک انتخاب کنید که به گلدان جدا نیاز ندارد.\n\n## یک یادداشت کوتاه\nیک خاطره مشترک را در یک جمله بنویسید و همراه رزهای قرمز بفرستید.'
      const id=replace?6:run(insert,'journal',a.title,a.description,a.body,a.image,0,0,now).lastInsertRowid
      ids.set(index+6,id)
      run('INSERT INTO journal_import VALUES(?,?,?)',a.key,id,replace?prior.updated:now)
    }
    for(const [i,a] of articles.entries()){
      const body=a.body.replace(/\]\(\/journal\/(\d+)\)/g,(_,n)=>'](/journal/'+(ids.get(+n)||n)+')')
      run('UPDATE content SET title=?,description=?,body=?,image=?,updated=? WHERE id=?',a.title,a.description,body,a.image,now,ids.get(i+6))
    }
    db.exec('COMMIT')
  }catch(error){db.exec('ROLLBACK');throw error}
}
function render(p,{get,esc,base,cards,section}){
  const imported=get('SELECT * FROM journal_import WHERE id=?',p.id)
  const article=articles.find(a=>a.image===p.image)
  const source=sources[imported?.key]
  const products=new Map(),headings=[]
  function inline(line){
    return esc(line).replace(/\[([^\[\]]+)\]\((\/studio|\/(shop|journal)\/(\d+))\)/g,(_,label,path,kind,id)=>{
      if(kind){
        const row=get('SELECT * FROM content WHERE kind=? AND id=?',kind,id)
        if(!row)return label
        if(kind==='shop')products.set(row.id,row)
      }
      return '<a href="'+path+'">'+label+'</a>'
    })
  }
  const text=p.body.split(/\r?\n/).filter(Boolean).map(l=>{
    if(!l.startsWith('## '))return '<p>'+inline(l)+'</p>'
    const caption=esc(l.slice(3)),id='part-'+(headings.length+1)
    headings.push('<a href="#'+id+'">'+caption+'</a>')
    return '<h2 id="'+id+'">'+caption+'</h2>'
  }).join('')
  const minutes=Math.ceil(p.body.split(/\s+/).length/175).toLocaleString('fa')
  const url=base+'/journal/'+p.id
  const schema={'@type':'Article',headline:p.title,name:p.title,description:p.description,image:base+p.image,inLanguage:'fa-IR',mainEntityOfPage:url,datePublished:imported?.published,dateModified:p.updated,author:{'@type':'Organization',name:'گل نرگس',url:base+'/about'},publisher:{'@type':'Organization',name:'گل نرگس',url:base}}
  const html=`<section class="story"><a href="/journal">مجله گل نرگس ←</a>
    <h1>${esc(p.title)}</h1>
    <div class="byline">گل نرگس · <time datetime="${p.updated}">${new Date(p.updated).toLocaleDateString('fa-IR',{dateStyle:'long',timeZone:'Asia/Tehran'})}</time> · ${minutes} دقیقه مطالعه</div>
    <img class="cover" src="${p.image}" width="1200" height="600" alt="${esc(article?.alt||p.title)}" fetchpriority="high">
    <article>${headings.length?'<details><summary>در این مطلب</summary>'+headings.join('')+'</details>':''}
    ${text}${source?'<div class="reference">منبع · <a href="'+source[1]+'">'+source[0]+'</a></div>':''}
    </article></section>
    ${products.size?section('گل‌های مرتبط','/shop',cards([...products.values()])):'<section class="center"><a class="btn" href="/shop">انتخاب گل</a></section>'}`
  return {html,schema}
}
module.exports={install,render}
