const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch({channel:'chrome'});try{const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(20000);p.on('pageerror',e=>console.log(e.message));const btn=name=>p.getByRole('button',{name,exact:true}),click=name=>btn(name).click(),next=()=>click('Next step'),select=k=>p.locator('select').filter({has:p.locator('option',{hasText:'Junction disruption'})}).selectOption(String(k));await p.goto('http://localhost:5173/demo');
const phase=async s=>p.locator('fieldset[data-phase="'+s+'"]').waitFor(),previous=()=>click('Previous step')
const shot=n=>p.screenshot({path:'docs/screenshots/'+n+'.png',fullPage:true})
async function baseline(dest,alg){
 await next();await next();await p.locator('select').selectOption(dest);await next();await next();await p.locator('select').selectOption(alg);await next()
 await click('Compute baseline');for(let i=0;i<4;i++)await next()
 console.log('baseline',dest,alg,(await p.locator('fieldset p').first().textContent()).slice(0,65))
}
async function simulate(k){
 await select(k);await next();await click('Start Simulation');await phase(k===2?'no_path':'success')
 assert(await btn('Next step').isEnabled())
 await next();await p.getByRole('link',{name:'Return to dashboard'}).waitFor()
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 console.log('Step 12',k,await p.locator('.impact-report p').nth(1).textContent())
}
await click('Fullscreen');await p.waitForFunction(()=>document.fullscreenElement!==null);await click('Fullscreen')
await baseline('1','A*')
await p.evaluate(()=>localStorage.setItem('routemind.demo.shipments','[null]'))
for(const k of [1,0,2,3,4,5]){
 await simulate(k)
 if(k===0||k===2){
 const dl=p.waitForEvent('download');await click('Export CSV');assert.match((await dl).suggestedFilename(),/csv$/)
 await shot('step12-'+k)
 await p.pdf({path:'docs/screenshots/report-'+k+'.pdf',format:'A4',printBackground:true})
 }
 await previous();await click('Reset Simulation');await phase('idle');assert(await btn('Next step').isDisabled());await previous()
}
await select(0);await next()
await p.route('**/graph.json',r=>r.fulfill({status:503,body:'offline'}))
await click('Start Simulation');await phase('error');await p.unroute('**/graph.json');await click('Retry');await phase('success');await next()
for(const [d,a] of [['1','Dijkstra'],['2','A*']]){
 await click('Restart demonstration');await baseline(d,a);await simulate(0)
}
console.log('PASS')
}finally{await b.close()}})().catch(e=>{console.error(e.message);process.exitCode=1})