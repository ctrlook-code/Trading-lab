// Rà soát nhanh Trading Lab: 5 tab + 4 chế độ Lọc ở 390 px và 320 px.
// In: tràn ngang, khung có hơn một nút chính, lỗi JS. Lưu ảnh toàn trang (390 px).
// Dùng: node ra_soat.js /đường/dẫn/index.html [thư_mục_ảnh]
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]||'index.html'),OUT=process.argv[3]||'ra_soat_anh';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const errs=[],cons=new Set();let bad=0;
 for(const w of [390,320]){const pg=await b.newPage({viewport:{width:w,height:800},deviceScaleFactor:1});
  pg.on('pageerror',e=>errs.push(w+'px: '+e.message));pg.on('console',m=>{if(m.type()=='error')cons.add(m.text().slice(0,160))});
  await pg.route('**/*',r=>{const u=new URL(r.request().url());return u.protocol==='file:'||u.host.includes('binance')?r.continue():r.abort()});
  await pg.goto('file://'+HTML);await pg.waitForTimeout(600);
  const scan=()=>pg.evaluate(()=>{const vis=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
   const over=document.documentElement.scrollWidth-innerWidth;
   const prim=[...document.querySelectorAll('section.card')].filter(vis).map(c=>({h:((c.querySelector('h2')||{}).textContent||c.id||'').trim(),n:[...c.querySelectorAll('button')].filter(x=>vis(x)&&!x.closest('details:not([open])')&&!/\b(s|x|ovb)\b/.test(x.className)&&!x.closest('.seg,.chips,.tabs,#dock,.ov,table,.lr,.pk')).map(x=>x.textContent.trim().slice(0,20))})).filter(c=>c.n.length>1);
   return{over,prim}});
  const tabs=[['tbLab','lab'],['tbGop','gop'],['tbLoc','loc'],['tbLive','gia'],['tbBot','bot']];
  for(const [id,nm] of tabs){await pg.click('#'+id);await pg.waitForTimeout(nm=='gia'?2500:300);
   const modes=nm=='loc'?await pg.$$eval('#f_seg [data-m]',B=>B.map(x=>x.dataset.m)):[null];
   for(const m of modes){if(m){await pg.click(`#f_seg [data-m=${m}]`);await pg.waitForTimeout(200)}
    const r=await scan(),lb=nm+(m?'·'+m:'');const ok=r.over<=0&&!r.prim.length;if(!ok)bad++;
    console.log(`${w}px ${lb.padEnd(8)} ${ok?'ổn':'CẦN XEM'}${r.over>0?' · tràn ngang '+r.over+'px':''}${r.prim.length?' · nhiều nút chính: '+JSON.stringify(r.prim):''}`);
    if(w==390)await pg.screenshot({path:path.join(OUT,lb.replace('·','_')+'.png'),fullPage:true})}}
  await pg.close()}
 console.log('\nLỖI JS:',errs.length?'\n'+errs.join('\n'):'không có');
 console.log('LỖI CONSOLE:',cons.size?'\n'+[...cons].join('\n'):'không có','\n(WebSocket bị chặn trong máy thử là giới hạn môi trường, không phải lỗi app)');
 console.log('Ảnh:',path.resolve(OUT));await b.close();process.exit(errs.length||bad?1:0)})();
