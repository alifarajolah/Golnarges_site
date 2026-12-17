const catalog={
  names:require('./flowers').types.map(f=>f.name),
  defaults:require('./flowers').types.map(f=>f.color),
  colors:['صورتی','قرمز','سفید','بنفش','زرد','هلویی','زرشکی','یاسی','آبی'],
  papers:['صورتی','کرم','سبز','سفید','یاسی','ذغالی','آبی مه‌آلود','کرافت'],
  ribbons:['زرشکی','صورتی','شامپاینی','سبز','سفید','بنفش','مشکی','طلایی'],
  styles:['کره‌ای','بادبزنی','کلاسیک','بدون کاغذ'],
  bows:['ساتن','دولا','دنباله‌دار','بدون روبان']
}
function studioView({icon,form,q,rates}){
  const tool=(id,title,svg)=>`<button id="${id}" title="${title}" aria-label="${title}">${icon(svg)}</button>`
  return `<link rel="stylesheet" href="/studio.css"><section class="studio">
    <div class="scene">
      <div id="canvas" data-rates="${rates().join(',')}" data-catalog='${JSON.stringify(catalog)}'></div>
      <div class="toolbar history">${tool('undo','بازگردانی','undo-2')}${tool('redo','انجام دوباره','redo-2')}</div>
      <div class="toolbar view">${tool('rotate','چرخش خودکار','rotate-3d')}${tool('closer','بزرگ‌نمایی','zoom-in')}${tool('farther','کوچک‌نمایی','zoom-out')}${tool('fit','نمای اولیه','scan')}</div>
      <div class="hint">${icon('move')} گل را جابه‌جا کن، زمینه را بکش تا بچرخد</div>
    </div>
    <div class="designer">
      <h1>طراحی دسته‌گل</h1>
      <div class="tabs">${['گل‌ها','کاغذ','روبان'].map((name,i)=>`<button data-tab="${i}" aria-pressed="${!i}">${icon(['flower-2','layers','ribbon'][i])}${name}</button>`).join('')}</div>
      <div class="edit-panel">
        <div data-panel="0">
          <div class="varieties"><label for="variety-search">انتخاب گل</label><input id="variety-search" type="search" placeholder="جستجو در ۲۰ نوع گل"></div><div class="options">${catalog.names.map((n,i)=>`<button data-flower="${i}"><img src="/${i}.webp" alt="">${n} +</button>`).join('')}</div>
          <div class="row"><div class="picker">${tool('prev','شاخه قبلی','chevron-right')}<b id="selected"></b>${tool('next','شاخه بعدی','chevron-left')}</div>
          <button class="plain" id="remove">${icon('trash-2')} حذف</button></div>
          <div id="colors" class="swatches"></div>
          <label>ارتفاع<input id="height" type="range" min="85" max="300"></label>
          <label>عمق<input id="depth" type="range" min="-237" max="237"></label>
          <button id="tidy" class="plain">${icon('refresh-ccw')} چیدمان خودکار</button>
        </div>
        ${['paper','bow'].map((id,i)=>`<div data-panel="${i+1}" hidden>
          <h3>مدل ${i?'روبان':'کاغذ'}</h3><div id="${id}" class="models"></div>
          <h3>رنگ ${i?'روبان':'کاغذ'} <small></small></h3><div class="swatches" id="${i?'ribbon':'wrap'}"></div>
        </div>`).join('')}
      </div>
      <h2 id="sum" aria-live="polite"></h2>
      ${q.user?form('/add','<input type="hidden" name="design" id="design">','افزودن به سبد خرید'):'<a class="btn" href="/login?next=/studio">ورود و خرید</a>'}
    </div></section><script type="module" src="/studio.js"></script>`
}
function designItem(s,{rates,check}){
  let d
  try{d=JSON.parse(s)}catch{check(false)}
  check(d&&Array.isArray(d.flowers)&&d.flowers.length>=1&&d.flowers.length<=25)
  function range(v,min,max){check(Number.isInteger(v)&&v>=min&&v<=max);return v}
  const {wrap,paper=0,bow=0,ribbon=0,version=1}=d
  range(version,1,2)
  const {names,colors,papers,ribbons,styles,bows}=catalog
  function choice(arr,v){return arr[range(v,0,arr.length-1)]}
  const paperColor=choice(papers,wrap),bowColor=choice(ribbons,ribbon)
  const packaging=choice(styles,paper)+(paper===3?'':' '+paperColor)+' • '+choice(bows,bow)+(bow===3?'':' '+bowColor)
  const prices=rates()
  let price=prices.at(-1)
  const counts=new Map()
  const flowers=d.flowers.map(f=>{
    check(f&&typeof f==='object')
    const {t,c,x,y,z,h}=f
    const name=choice(names,t)+' '+choice(colors,c)
    counts.set(name,(counts.get(name)||0)+1)
    price+=prices[t]
    if(version===1)return {t,c,h:range(h,-4,4),x:range(x,-5,5)}
    return {t,c,x:range(x,-237,237),y:range(y,85,300),z:range(z,-237,237)}
  })
  const details=packaging+' • '+Array.from(counts,([name,n])=>n.toLocaleString('fa')+' '+name).join('، ')
  return {title:'دسته‌گل اختصاصی',image:'/hero.webp',price,qty:1,details,design:JSON.stringify({version,flowers,wrap,paper,bow,ribbon})}
}
module.exports={studioView,designItem,catalog}



