if(location.pathname.endsWith('/shop/')){
  const q=new URLSearchParams(location.search).get('q')
  if(q){
    const cards=[...document.querySelectorAll('.card')]
    cards.forEach(c=>c.hidden=!(c.textContent+c.querySelector('img').alt).includes(q))
    if(cards.every(c=>c.hidden))document.querySelector('.grid').textContent='گلی پیدا نشد.'
  }
}