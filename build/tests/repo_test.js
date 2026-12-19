const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch(); 
 for (const url of ['http://localhost:8123/repo/index.html','http://localhost:8124/host.html']) {
  const p=await b.newPage({viewport:{width:1280,height:760}}); const errs=[];
  p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await p.goto(url); await p.waitForTimeout(2500);
  const info=await p.evaluate(()=>({boot:!!document.getElementById('boot')&&getComputedStyle(document.getElementById('boot')).display, canvas:document.querySelectorAll('canvas').length, dbg:!!window.__dbg, txt:document.body.innerText.slice(0,80)}));
  console.log(url,JSON.stringify(info),errs.slice(0,3));
  await p.screenshot({path:'/tmp/x/'+(url.includes('8124')?'b':'a')+'.png'});
 }
 await b.close();
})();
