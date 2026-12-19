const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:780}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(600);
  await p.click('#mPlay'); await p.click('#selGo'); await p.waitForTimeout(300);
  await p.mouse.click(1000,390); await p.click('#pickGo'); await p.waitForTimeout(300);
  await p.evaluate(()=>{const g=__dbg.G; g.dna=120; for(const id of ['air1','water1','cough','fever','rash']){g.owned.add(id)} __dbg.recalc();});
  await p.click('#evoBtn'); await p.waitForTimeout(600);
  await p.click('#tabs .tab[data-t=sym]'); await p.waitForTimeout(600); await p.screenshot({path:'/tmp/w1.png'});
  await p.click('.trait[data-id=immu]'); await p.click('#buyBtn'); await p.waitForTimeout(800); await p.screenshot({path:'/tmp/w2.png'});
  await p.click('#webAll'); await p.waitForTimeout(400); await p.screenshot({path:'/tmp/w3.png'});
  await p.click('#tabs .tab[data-t=trans]'); await p.waitForTimeout(500); await p.screenshot({path:'/tmp/w4.png'});
  console.log('errs',errs);
  await b.close();
})();
