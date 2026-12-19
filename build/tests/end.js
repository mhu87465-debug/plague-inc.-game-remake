const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:390,height:780}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(300);
  await p.click('#mPlay'); await p.click('#selGo'); await p.waitForTimeout(300);
  await p.mouse.click(200,400); await p.click('#pickGo'); await p.waitForTimeout(500);
  await p.screenshot({path:'/tmp/m1.png'});
  await p.evaluate(()=>{const g=__dbg.G; g.cure.deployed=true; g.cure.since=0; for(const s of g.c){s.I=0.2}; });
  await p.waitForTimeout(2500); await p.screenshot({path:'/tmp/m2.png'});
  console.log('errs',errs, await p.evaluate(()=>__dbg.mode));
  await b.close();
})();
