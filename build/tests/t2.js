const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:760}});
  p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto('file:///home/user/plague/index.html'); await p.waitForTimeout(500);
  await p.click('#mPlay'); await p.click('#selGo'); await p.waitForTimeout(400);
  console.log(await p.evaluate(()=>JSON.stringify({n:C.length,p:C[0].p.length,view,SW,SH,WW,WH,mode:__dbg.mode, hide:document.getElementById('map').className})));
  await b.close();
})();
