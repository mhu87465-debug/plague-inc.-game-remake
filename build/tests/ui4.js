const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:780}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(600);
  await p.click('#mPlay'); await p.click('.tcard[data-id=virus]'); await p.click('#selGo'); await p.waitForTimeout(300);
  await p.mouse.click(1000,390); await p.click('#pickGo'); await p.waitForTimeout(300);
  await p.evaluate(()=>{const g=__dbg.G; g.owned.add('air1'); g.owned.add('water1'); __dbg.recalc(); g.mutCd=1; });
  await p.click('#speed button[data-s="4"]');
  const t0=await p.evaluate(()=>__dbg.G.day); await p.waitForTimeout(5000); const t1=await p.evaluate(()=>__dbg.G.day);
  console.log('4x days in 5s:', t1-t0);
  await p.click('#speed button[data-s="1"]'); const a=await p.evaluate(()=>__dbg.G.day); await p.waitForTimeout(5000); console.log('1x days in 5s:', (await p.evaluate(()=>__dbg.G.day))-a);
  await p.click('#speed button[data-s="4"]'); await p.waitForTimeout(25000);
  console.log('cards', await p.evaluate(()=>document.querySelectorAll('.mut').length), 'bubbles', await p.evaluate(()=>__dbg.G.bubbles.length), 'day', await p.evaluate(()=>__dbg.G.day));
  await p.screenshot({path:'/tmp/x1.png'});
  if (await p.locator('.mut [data-a=dev]').count()) { const before=await p.evaluate(()=>__dbg.G.owned.size); await p.locator('.mut [data-a=dev]').first().click(); await p.waitForTimeout(300); console.log('owned', before, '->', await p.evaluate(()=>__dbg.G.owned.size)); }
  console.log('errs',errs);
  await b.close();
})();
