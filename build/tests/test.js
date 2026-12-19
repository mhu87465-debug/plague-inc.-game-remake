const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:760}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file:///home/user/plague/index.html'); await p.waitForTimeout(800);
  await p.click('#mPlay'); await p.waitForTimeout(300);
  await p.click('#selGo'); await p.waitForTimeout(500);
  console.log('errs',errs);
  await p.screenshot({path:'/tmp/s3.png'});
  await b.close();
})();
