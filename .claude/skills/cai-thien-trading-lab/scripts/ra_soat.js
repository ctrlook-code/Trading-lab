// Rà soát nhanh Trading Lab: 5 tab + 4 chế độ Lọc ở 390 px và 320 px.
// In: tràn ngang, khung có hơn một nút chính, chữ bị cắt trong ô chọn/ô nhập, ô nhập lệch hàng trong lưới ô, lỗi JS. Lưu ảnh toàn trang (390 px).
// Thêm: chạy lại ở tiếng Anh và tiếng Trung (mở mọi mục thu gọn) để tìm câu chưa dịch (còn chữ tiếng Việt, bỏ qua mã và tên
// không cần dịch), và ở giao diện Sáng (tràn ngang, ảnh sang_*.png để xem bằng mắt).
// Dùng: node ra_soat.js /đường/dẫn/index.html [thư_mục_ảnh]
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]||'index.html'),OUT=process.argv[3]||'ra_soat_anh';fs.mkdirSync(OUT,{recursive:true});
const VI=/[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i;
const TABS=[['tbLab','lab'],['tbGop','gop'],['tbLoc','loc'],['tbLive','gia'],['tbBot','bot']];
(async()=>{const b=await chromium.launch();const errs=[],cons=new Set();let bad=0;
 const mo=async(w,set)=>{const pg=await b.newPage({viewport:{width:w,height:800},deviceScaleFactor:1});
  pg.on('pageerror',e=>errs.push(w+'px'+(set?' '+JSON.stringify(set):'')+': '+e.message));pg.on('console',m=>{if(m.type()=='error')cons.add(m.text().slice(0,160))});
  await pg.route('**/*',r=>{const u=new URL(r.request().url());return u.protocol==='file:'||u.host.includes('binance')?r.continue():r.abort()});
  if(set)await pg.addInitScript(s=>{if(sessionStorage.x)return;sessionStorage.x=1;localStorage.setItem('tl_set',JSON.stringify(s))},set);
  await pg.goto('file://'+HTML);await pg.waitForTimeout(600);return pg};
 /* Đi qua 5 tab và 4 chế độ Lọc, gọi fn(tên màn hình) ở mỗi màn hình */
 const diQua=async(pg,fn)=>{for(const [id,nm] of TABS){await pg.click('#'+id);await pg.waitForTimeout(nm=='gia'?2500:300);
  const modes=nm=='loc'?await pg.$$eval('#f_seg [data-m]',B=>B.map(x=>x.dataset.m)):[null];
  for(const m of modes){if(m){await pg.click(`#f_seg [data-m=${m}]`);await pg.waitForTimeout(200)}await fn(nm+(m?'·'+m:''))}}};
 const scan=pg=>pg.evaluate(()=>{const vis=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
  const over=document.documentElement.scrollWidth-innerWidth;
  const prim=[...document.querySelectorAll('section.card')].filter(vis).map(c=>({h:((c.querySelector('h2')||{}).textContent||c.id||'').trim(),n:[...c.querySelectorAll('button')].filter(x=>vis(x)&&!x.closest('details:not([open])')&&!/\b(s|x|ovb)\b/.test(x.className)&&!x.closest('.seg,.chips,.tabs,#dock,.ov,table,.lr,.pk')).map(x=>x.textContent.trim().slice(0,20))})).filter(c=>c.n.length>1);
  /* Chữ bị cắt: ô chọn (chữ của lựa chọn đang chọn) hoặc ô nhập chữ dài hơn chỗ hiện */
  const cv=document.createElement('canvas').getContext('2d'),cut=[...document.querySelectorAll('select,input[type=text],input:not([type])')].filter(e=>vis(e)&&!e.closest('details:not([open])')).map(e=>{
   const cs=getComputedStyle(e);cv.font=cs.font;const t=e.tagName=='SELECT'?((e.options[e.selectedIndex]||{}).text||''):e.value;
   const w=cv.measureText(t).width,av=e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);return w>av+1?(e.id||e.name||'?')+' “'+t.slice(0,28)+'”':null}).filter(Boolean);
  /* Ô nhập lệch hàng: trong một lưới ô (.grid), các ô cùng hàng phải thẳng hàng (nhãn dài xuống dòng từng đẩy ô bên cạnh xuống) */
  const mis=[];for(const g of document.querySelectorAll('.grid')){if(!vis(g)||g.closest('details:not([open])'))continue;const R={};
   for(const l of g.children){if(!vis(l))continue;const c=l.querySelector('input:not([type=checkbox]),select,textarea');if(!c||!vis(c))continue;const k=Math.round(l.getBoundingClientRect().top);(R[k]=R[k]||[]).push(c)}
   for(const L of Object.values(R)){const t=L.map(c=>c.getBoundingClientRect().top);if(Math.max(...t)-Math.min(...t)>2)mis.push(L.map(c=>c.id).join('/'))}}
  return{over,prim,cut,mis}});
 for(const w of [390,320]){const pg=await mo(w);
  await diQua(pg,async lb=>{const r=await scan(pg);const ok=r.over<=0&&!r.prim.length&&!r.cut.length&&!r.mis.length;if(!ok)bad++;
   console.log(`${w}px ${lb.padEnd(8)} ${ok?'ổn':'CẦN XEM'}${r.over>0?' · tràn ngang '+r.over+'px':''}${r.prim.length?' · nhiều nút chính: '+JSON.stringify(r.prim):''}${r.cut.length?' · chữ bị cắt: '+r.cut.join(', '):''}${r.mis.length?' · ô lệch hàng: '+r.mis.join(', '):''}`);
   if(w==390)await pg.screenshot({path:path.join(OUT,lb.replace('·','_')+'.png'),fullPage:true})});
  await pg.close()}
 /* Mở mọi mục thu gọn (Thông số khác, form Thêm nhắc, Tạo sổ…) rồi quét lại chữ bị cắt, ô lệch hàng (390 và 320 px) */
 for(const w of [390,320]){const pg=await mo(w);await diQua(pg,async lb=>{await pg.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));await pg.waitForTimeout(200);
  const r=await scan(pg);if(r.cut.length||r.mis.length){bad++;console.log(`${w}px ${lb.padEnd(8)} CẦN XEM (mở mục)${r.cut.length?' · chữ bị cắt: '+r.cut.join(', '):''}${r.mis.length?' · ô lệch hàng: '+r.mis.join(', '):''}`)}});await pg.close()}
 /* Ngôn ngữ: mở mọi mục thu gọn ở từng màn hình rồi đọc danh sách câu bộ dịch chưa tìm thấy (tlMiss, tlMissP) */
 for(const lang of ['en','zh']){const pg=await mo(390,{lang});
  const lay=[];await diQua(pg,async lb=>{await pg.waitForTimeout(250);const r=await scan(pg);if(r.cut.length||r.mis.length){bad++;lay.push(`${lb}${r.cut.length?' · chữ bị cắt: '+r.cut.join(', '):''}${r.mis.length?' · ô lệch hàng: '+r.mis.join(', '):''}`)}
   await pg.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));await pg.waitForTimeout(250)});
  if(lay.length)console.log(`${lang.padEnd(5)} CẦN XEM · bố cục:\n  `+lay.join('\n  '));
  const m=await pg.evaluate(()=>[...(window.tlMiss||[]),...(window.tlMissP||[])]);const v=[...new Set(m.filter(s=>VI.test(s)))];if(v.length)bad++;
  console.log(`${lang.padEnd(5)} ${v.length?'CẦN XEM · '+v.length+' câu chưa dịch:\n  '+v.slice(0,15).map(s=>s.slice(0,90)).join('\n  '):'ổn · không còn câu tiếng Việt chưa dịch'}`);await pg.close()}
 /* Giao diện Sáng: tràn ngang và ảnh để xem bằng mắt */
 {const pg=await mo(390,{th:'light'});const lt=await pg.evaluate(()=>document.documentElement.classList.contains('lt'));if(!lt){bad++;console.log('sáng  CẦN XEM · không bật được giao diện Sáng (html.lt)')}
  await diQua(pg,async lb=>{const r=await scan(pg);if(r.over>0)bad++;console.log(`sáng  ${lb.padEnd(8)} ${r.over>0?'CẦN XEM · tràn ngang '+r.over+'px':'ổn'}`);
   await pg.screenshot({path:path.join(OUT,'sang_'+lb.replace('·','_')+'.png'),fullPage:true})});await pg.close()}
 console.log('\nLỖI JS:',errs.length?'\n'+errs.join('\n'):'không có');
 console.log('LỖI CONSOLE:',cons.size?'\n'+[...cons].join('\n'):'không có','\n(WebSocket bị chặn trong máy thử là giới hạn môi trường, không phải lỗi app)');
 console.log('Ảnh:',path.resolve(OUT),'(sang_*.png: giao diện Sáng)');await b.close();process.exit(errs.length||bad?1:0)})();
