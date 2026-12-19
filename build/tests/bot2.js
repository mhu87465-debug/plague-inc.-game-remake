const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1280,height:760}});
  p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto('http://localhost:8123/index.html'); await p.waitForTimeout(500);
  const res = await p.evaluate(()=>{
    const out=[]; const idx=n=>__dbg.C.findIndex(c=>c.n===n);
    function run(label,type,diff,order,days){
      __dbg.newGame(type,diff,'T',idx('India')); const g=__dbg.G; const log=[]; let firstAware=-1, firstClose=-1;
      for(let d=0; d<days && !g.over; d++){
        g.dna += g.bubbles.filter(b=>b.kind!=='cure').reduce((s,b)=>s+b.val,0)*.8; g.bubbles=g.bubbles.filter(b=>b.kind==='cure');
        for(const id of order){ const o=__dbg.TR.find(t=>t.id===id); if(!o||g.owned.has(id)) continue; if(o.only&&o.only!==type) continue; if(!o.req.every(r=>g.owned.has(r))) continue; const cst=Math.round(o.cost*(g.type.cost||1)); if(g.dna>=cst){g.dna-=cst;g.owned.add(id); if(o.reshuffle) g.cure.p*=(1-o.reshuffle); __dbg.recalc();} break; }
        __dbg.step();
        const aw=g.c.filter(s=>s.aware).length, cl=g.c.filter(s=>s.airX||s.seaX||s.bordX).length;
        if(firstAware<0&&aw) firstAware=g.day; if(firstClose<0&&cl) firstClose=g.day;
        if(d%75===0) log.push(g.day+': I='+(g.stats.I/1e6|0)+'M D='+(g.stats.D/1e6|0)+'M ctr='+g.stats.ctr+' aware='+aw+' closed='+cl+' lvl4+='+g.c.filter(s=>s.lvl>=4).length+' cure='+g.cure.p.toFixed(1)+' stage='+g.stage);
      }
      return {label,day:g.day,over:g.over,cure:+g.cure.p.toFixed(1),firstAware,firstClose,I:g.stats.I/1e6|0,D:g.stats.D/1e6|0,log};
    }
    const trans=['air1','water1','bird1','air2','water2','insect1','rodent1','heat1','cold1','blood1','livestock1','air3','water3','heat2','cold2','rodent2','insect2','livestock2','bird2','skyborne','portrot'];
    out.push(run('SILENT (transmission only)','bacteria','normal',trans,700));
    out.push(run('MILD (cough,rash)','bacteria','normal',['air1','water1','cough','rash','bird1','air2','water2','heat1','cold1','insect1','rodent1'],700));
    out.push(run('LOUD (full lethal)','bacteria','normal',['air1','water1','cough','rash','bird1','sneeze','air2','water2','pneu','fever','heat1','cold1','insect1','rodent1','lung','absc','immu','anae','organ','hemo'],700));
    out.push(run('SILENT virus','virus','normal',trans,500));
    out.push(run('SILENT nano','nano','normal',trans,300));
    return out;
  });
  for(const r of res){ console.log('==',r.label,'| day',r.day,'over',r.over,'cure',r.cure,'firstAware',r.firstAware,'firstClose',r.firstClose,'I',r.I+'M','D',r.D+'M'); console.log('  '+r.log.join('\n  ')); }
  await b.close();
})();
