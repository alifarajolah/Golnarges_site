const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
Object.assign(process.env,{PORT:'3192',DB_PATH:':memory:',NODE_ENV:'test',SITE_URL:'http://127.0.0.1:3192',ADMIN_PASSWORD:'test-admin-only'})
const server=require('./server')
async function test(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({baseURL:process.env.SITE_URL,viewport:{width:1280,height:840}})
  p.setDefaultTimeout(5000)
  const fill=(name,val)=>p.fill('[name='+name+']',val)
  async function submit(){
    const wait=p.waitForResponse(r=>r.url().endsWith('/login')&&r.request().method()==='POST')
    await p.click('#auth [type=submit]');await wait
  }
  await p.goto('/login?next=/cart')
  await fill('phone','123');await submit()
  await p.waitForSelector('#error-phone:not(:empty)')
  assert(await p.isVisible('#error-password'))
  await p.click('.modes a:nth-child(2)')
  await fill('phone','۰۹۱۲۰۰۰۰۰۰۰');await fill('password','123')
  await submit();await p.waitForSelector('#error-name:not(:empty)')
  assert.equal(await p.inputValue('[name=phone]'),'۰۹۱۲۰۰۰۰۰۰۰')
  await p.waitForTimeout(500);await p.screenshot({path:'auth-preview.jpg'})
  await p.click('#show-pass');assert.equal(await p.getAttribute('#auth-password','type'),'text');await p.click('#show-pass');assert.equal(await p.getAttribute('#auth-password','type'),'password')
  await fill('name','نام آزمایشی');await fill('password','mypassword')
  await submit();await p.waitForURL('**/cart')
  await p.context().clearCookies()
  await p.goto('/login?mode=register')
  await fill('name','آزمایش');await fill('phone','09120000000');await fill('password','mypassword')
  await submit();await p.waitForSelector('#error-phone:not(:empty)')
  await p.click('.modes a:first-child')
  await fill('password','wrong');await submit();await p.waitForSelector('#error-password:not(:empty)')
  await fill('password','mypassword');await submit();await p.waitForURL('**/orders')
  await p.goto('/saleh_admin');await fill('phone','admin');await fill('password','wrong')
  await submit();await p.waitForSelector('#error-password:not(:empty)')
  await p.emulateMedia({reducedMotion:'reduce'});await p.goto('/')
  assert(!(await p.isVisible('.petals')))
  console.log('Auth, registration, redirect, inline errors and reduced motion OK')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())


