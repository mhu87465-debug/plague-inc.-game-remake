const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:760}});
  p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(400);
  const res = await p.evaluate(()=>{
    const out=[];
    const zeros={bacteria:'India',virus:'China'};
    const idx=n=>C.findIndex(c=>c.n===n);
    function run(type,diff,zero,strategy){
      __dbg.newGame(type,diff,'T',idx(zero)); const g=__dbg.G;
      const order = strategy;
      let log=[];
      for(let d=0; d<900 && !g.over; d++){
        // collect all bubbles
        g.dna += g.bubbles.filter(b=>b.kind!=='cure').reduce((s,b)=>s+b.val,0)*0.8; g.bubbles=g.bubbles.filter(b=>b.kind==='cure');
        for(const id of order){ const o=__dbg.TR.find(t=>t.id===id); if(!o||g.owned.has(id)) continue; if(o.only&&o.only!==type) continue; if(!o.req.every(r=>g.owned.has(r))) continue; const cst=Math.round(o.cost*(g.type.cost||1)); if(g.dna>=cst){g.dna-=cst;g.owned.add(id); if(o.reshuffle) g.cure.p*= (1-o.reshuffle); __dbg.recalc();} break; }
        __dbg.step();
        if(d%60===0) log.push(d+': I='+(g.stats.I/1e6|0)+'M D='+(g.stats.D/1e6|0)+'M ctr='+g.stats.ctr+' cure='+g.cure.p.toFixed(0));
      }
      return {type,diff,day:g.day,I:g.stats.I|0,D:g.stats.D|0,H:g.stats.H|0,cure:+g.cure.p.toFixed(1),over:g.over,ctr:g.stats.ctr,log};
    }
    const order=['air1','water1','cough','rash','bird1','sneeze','air2','water2','insect1','heat1','cold1','pneu','rodent1','fever','drug1','vomit','diar','heat2','cold2','livestock1','blood1','gen1','insom','seiz','immu','absc','lung','hemo','coma','necro','anae','organ','gen2','palsy','resh1','resh2'];
    for(const [t,d] of [['bacteria','normal'],['bacteria','brutal'],['virus','normal'],['prion','normal'],['neurax','normal'],['nano','normal'],['bio','normal']]) out.push(run(t,d,'India',order));
    return out;
  });
  for(const r of res){ console.log(r.type,r.diff,'day',r.day,'over',r.over,'cure',r.cure,'ctr',r.ctr,'H',r.H,'D',r.D); console.log('  '+r.log.join('\n  ')); }
  await b.close();
})();
