// Đối chiếu Robot nhắc PP6 (chạy thật trong trình duyệt) với PP6 của Lab (makeDonchian) trên cùng một đường giá nến 1 phút, không cần mạng.
// Giá: đường 1 phút ngẫu nhiên có xu hướng và đi ngang xen kẽ (cố định theo hạt giống), nến M15/H1 gộp từ chính các nến 1 phút đó.
// Robot: thêm nhắc PP6 qua form, bật, ẩn app 3,5 ngày rồi mở lại → nhắc bù xét lại từng nến 1 phút (đúng đường đi của Lab: nến tăng O→L→H→C, giảm O→H→L→C).
// Mọi tin Telegram (giả lập) được đọc lại thành sự kiện: vào lệnh (giờ, chiều, giá vào, cắt lỗ, chốt lời), thoát (giờ, lý do, giá), dời cắt lỗ.
// Lab chạy trên cùng các điểm giá, cùng cửa sổ nến mà Robot tải để tính kênh và ATR. Hai bên phải ra cùng chuỗi sự kiện
// (dời cắt lỗ: cùng nến khung, vì Lab bỏ qua giá mở bằng giá đóng trước nên có thể ghi trễ một phút).
// Chạy trên nến thật 8 sản phẩm × 6,5 ngày (12/2026): bản trước lệch 15/16 nhắc (chặn vào lại cả hai chiều sau khi thoát; giá vào lấy đỉnh nến 1 phút).
// Dùng: node doi_chieu_robot.js /đường/dẫn/index.html   (thoát mã 1 nếu có mục sai)
const {chromium}=require('playwright'),path=require('path');const {loadMethods}=require('./methods.js');
const HTML=path.resolve(process.argv[2]||'index.html'),M=loadMethods(HTML);
let nOk=0,nBad=0;const ok=(ten,dk,ct)=>{if(dk)nOk++;else nBad++;console.log((dk?'✓ ':'✗ ')+ten+(dk||ct==null?'':' · '+ct))};
const MN=6e4,H=36e5,INT={'15m':9e5,'1h':36e5},TFL={'15m':'M15','1h':'H1'};
/* Đường giá 1 phút: mỗi 6–30 giờ đổi chế độ (tăng, giảm, đi ngang), dao động đổi theo chế độ; giá làm tròn 0,0001 */
function duong(seed,gia,TS,TE){let x=seed;const r=()=>(x=(x*16807)%2147483647)/2147483647,g=()=>{let u=0;for(let i=0;i<6;i++)u+=r();return(u-3)/Math.SQRT2};
 const A=[];let p=gia,tr=0,vo=0.0008,doi=TS;const rd=v=>Math.round(v*1e4)/1e4;
 for(let t=TS;t<=TE;t+=MN){if(t>=doi){const k=r();tr=k<0.35?0.00012:k<0.7?-0.00012:0;vo=0.0005+r()*0.0012;doi=t+(6+r()*24)*H}
  const o=rd(p),c=rd(p*Math.exp(tr+vo*g())),h=rd(Math.max(o,c)*(1+Math.abs(g())*vo*0.6)),l=rd(Math.min(o,c)*(1-Math.abs(g())*vo*0.6));
  A.push([t,String(o),String(h),String(l),String(c)]);p=c}return A}
const gop=(A,ms)=>{const O=[];for(const k of A){const t=Math.floor(k[0]/ms)*ms,z=O[O.length-1];
 if(!z||z[0]!==t)O.push([t,k[1],k[2],k[3],k[4]]);else{z[2]=String(Math.max(+z[2],+k[2]));z[3]=String(Math.min(+z[3],+k[3]));z[4]=k[4]}}return O};
const TE=Date.UTC(2026,10,20,12),TS=TE-3.5*24*H,T0=TS-6*24*H,SYM={AAAUSDT:[17,100],BBBUSDT:[29,2.5],CCCUSDT:[47,40],DDDUSDT:[71,7],EEEUSDT:[83,300],FFFUSDT:[97,0.9]},D={};
for(const [s,[sd,g]] of Object.entries(SYM)){const m=duong(sd,g,T0,TE);D[s]={'1m':m,'15m':gop(m,9e5),'1h':gop(m,H)}}
/* Mỗi sản phẩm một khung chỉ được một nhắc PP6: nhóm đầu thử H1 (chỉ mua, cắt lỗ ATR, chốt lời) và M15 (mua và bán, cắt lỗ và thoát theo kênh), nhóm sau M15 (mua và bán, cắt lỗ ATR, chốt lời) */
const CF=['AAAUSDT','BBBUSDT','CCCUSDT'].flatMap(s=>[{sym:s,tf:'1h',side:'buy',n:30,x:15,atr:1.5,rr:3},{sym:s,tf:'15m',side:'both',n:20,x:10,atr:0,rr:0}])
 .concat(['DDDUSDT','EEEUSDT','FFFUSDT'].map(s=>({sym:s,tf:'15m',side:'both',n:10,x:5,atr:2,rr:2})));
let NOW=0;const TG=[];
function binance(r){const u=new URL(r.request().url()),q=u.searchParams,s=q.get('symbol'),J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)}),d=D[s];
 if(!d)return r.fulfill({status:400,contentType:'application/json',body:'{"code":-1121,"msg":"Invalid symbol."}'});
 const now=Math.floor(NOW/MN)*MN,m=d['1m'].filter(x=>x[0]<=now);
 if(u.pathname=='/api/v3/ticker/price')return J({symbol:s,price:m[m.length-1][4]});
 if(u.pathname=='/api/v3/klines'){const iv=q.get('interval'),lim=Math.min(+q.get('limit')||500,1000),st=q.get('startTime'),en=q.get('endTime');if(!d[iv])return r.abort();
  /* Nến khung lớn chỉ trả tới phút hiện tại (nến đang chạy gộp tới giờ đó) */
  let A=iv=='1m'?m:gop(m,INT[iv]);if(st!=null)A=A.filter(x=>x[0]>=+st).slice(0,lim);else{if(en!=null)A=A.filter(x=>x[0]<=+en);A=A.slice(-lim)}return J(A)}
 return r.abort()}
(async()=>{const br=await chromium.launch(),ctx=await br.newContext({timezoneId:'UTC',viewport:{width:390,height:800}}),pg=await ctx.newPage();const errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await pg.clock.install({time:TS+30e3});
 await pg.addInitScript(()=>{window.__hid=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>__hid});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>__hid?'hidden':'visible'});
  class FW{constructor(u){this.url=u;this.readyState=0;setTimeout(()=>{if(this.readyState)return;this.readyState=1;this.onopen&&this.onopen({})},5)}
   send(){}close(){if(this.readyState==3)return;this.readyState=3;setTimeout(()=>this.onclose&&this.onclose({}),0)}}
  FW.CONNECTING=0;FW.OPEN=1;FW.CLOSING=2;FW.CLOSED=3;window.WebSocket=FW});
 await pg.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();if(u.host.includes('binance'))return binance(r);
  if(u.host=='api.telegram.org'){TG.push(new URLSearchParams(r.request().postData()||'').get('text'));return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"result":{"message_id":1}}'})}
  return r.abort()});
 const dh=async()=>{NOW=await pg.evaluate(()=>Date.now())};await dh();
 await pg.goto('file://'+HTML);await pg.waitForTimeout(500);await dh();await pg.click('#tbBot');await pg.waitForTimeout(100);
 await pg.evaluate(()=>{document.getElementById('r_addD').open=true;
  const s=(id,v)=>{const e=document.getElementById(id);if(e.type=='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('change'))};s('r_tk','123:ABC');s('r_chat','42');s('r_tgOn',true);s('r_cap',1e6);s('r_rk',1)});
 for(const c of CF){await pg.click('#r_typS [data-t=don]');await pg.evaluate(()=>document.getElementById('r_dpD').open=true);
  await pg.fill('#r_sym',c.sym);await pg.selectOption('#r_tf',c.tf);await pg.evaluate(v=>{const e=document.getElementById('r_ds');e.value=v;e.dispatchEvent(new Event('change'))},c.side);
  for(const [id,v] of [['r_dn',c.n],['r_dx',c.x],['r_da',c.atr],['r_dr',c.rr]])await pg.fill('#'+id,String(v));
  await pg.click('#r_add');await pg.waitForFunction(()=>!document.getElementById('r_add').disabled&&document.getElementById('r_err1').textContent);
  const t=await pg.innerText('#r_err1');if(!/Đã thêm/.test(t))ok(`Thêm nhắc PP6 ${c.sym} ${TFL[c.tf]}`,false,t)}
 await pg.click('#r_on');for(let i=0;i<10;i++){await pg.clock.runFor(1000);await pg.waitForTimeout(100)}
 const n0=TG.length;
 await pg.evaluate(()=>{__hid=true;document.dispatchEvent(new Event('visibilitychange'))});await pg.waitForTimeout(100);
 await pg.clock.fastForward(TE+30e3-(await pg.evaluate(()=>Date.now())));await dh();
 await pg.evaluate(()=>{__hid=false;document.dispatchEvent(new Event('visibilitychange'))});
 let last=-1,same=0;for(let i=0;i<400&&same<8;i++){await pg.waitForTimeout(300);await pg.clock.runFor(3000);await dh();if(TG.length===last)same++;else{same=0;last=TG.length}}
 const RL=await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')).rules.map(r=>({sym:r.sym,tf:r.tf,err:r.err})));
 await br.close();
 ok('Robot chạy hết đợt nhắc bù 3,5 ngày không lỗi trang, không nhắc lỗi, không nhắc trước khi ẩn app',!errs.length&&!n0&&!RL.some(r=>r.err),[...errs,...RL.filter(r=>r.err).map(r=>r.sym+' '+r.tf+': '+r.err),n0?n0+' nhắc trước khi ẩn (dữ liệu thử: giá đã ở ngoài kênh lúc bật Robot nên vào lệnh ngay, Lab không có điểm khởi đầu tương ứng; đổi hạt giống)':''].filter(Boolean).join(' | '));
 /* Tin Telegram → sự kiện */
 const vn=s=>parseFloat(String(s).replace(/\./g,'').replace(',','.'));
 const luc=s=>{const m=/Lúc (\d\d)\/(\d\d) (\d\d):(\d\d)/.exec(s);return m?Date.UTC(2026,+m[2]-1,+m[1],+m[3],+m[4]):null};
 const R={};for(const s of TG){const [ti,...b]=s.split('\n'),bo=b.join('\n'),m=/^(?:Nhắc bù · )?(\w+) (H1|M15): (.*)$/.exec(ti);if(!m)continue;
  const L=R[m[1]+' '+m[2]]||(R[m[1]+' '+m[2]]=[]),t=luc(bo),r=m[3];let x;
  if(x=/^PP6 → (MUA|BÁN)/.exec(r)){const g=/Giá ([\d.,]+) (?:vượt đỉnh|thủng đáy) kênh/.exec(bo),e=/tính lệnh từ giá (?:vào|chốt lời) ([\d.,]+)/.exec(bo),c=/Cắt lỗ ([\d.,]+)/.exec(bo),tp=/chốt lời ([\d.,]+) \(1:/.exec(bo);
   L.push({k:'in',t,d:x[1]=='MUA'?1:-1,e:vn((e||g)[1]),sl:vn(c[1]),tp:tp?vn(tp[1]):null})}
  else if(x=/^THOÁT lệnh (MUA|BÁN) · (.*)$/.exec(r)){const y=/chạm (?:mức cắt lỗ|mức chốt lời) ([\d.,]+)/.exec(bo);L.push({k:'out',t,why:{'cắt lỗ':'sl','thoát theo kênh':'ch','chốt lời':'tp'}[x[2]],y:vn(y[1])})}
  else if(x=/^dời cắt lỗ (?:lên|xuống) ([\d.,]+)/.exec(r))L.push({k:'mv',t,sl:vn(x[1])})}
 const K=x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4]}),gn=(a,b)=>a==null?b==null:b!=null&&Math.abs(a-b)<=Math.max(1e-4*Math.abs(b),6e-3);
 let tong=[0,0,0];
 for(const c of CF){const ms=INT[c.tf],m=D[c.sym]['1m'].map(K),Bt=D[c.sym][c.tf].map(K),key=c.sym+' '+TFL[c.tf];
  /* Cửa sổ nến Robot tải khi nhắc bù (donChan): tới hết nến trước nến cuối, đủ kênh + 40 nến + số nến của đợt */
  const o0=Math.floor(TS/ms)*ms+ms,o1=Math.floor(TE/ms)*ms,need=Math.min(1000,Math.max(c.n,c.x,20)+40+Math.round((o1-o0)/ms)),B=[...Bt.filter(b=>b.t<=o1-1).slice(-need),Bt.find(b=>b.t===o1)];
  const q={};M.donch.params.forEach(z=>q[z.k]=z.v);Object.assign(q,{side:c.side,ent:'stop',n:c.n,x:c.x,atr:c.atr,rr:c.rr,hold:0,capital:1e9,risk:1,cost:0});
  const i0=m.findIndex(b=>b.t===Math.floor(TS/MN)*MN),s=M.donch.make(q,m[i0].c);s.B=B;s.trace=[];const E=[];
  for(let i=i0+1;i<m.length&&m[i].t<=TE;i++){const b=m[i],ci=B.findIndex(z=>z.t===Math.floor(b.t/ms)*ms);s.cb=ci+1;
   for(const v of b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c])if(Math.abs(v-s.x)>1e-12){const n=s.trace.length;s.feed(v);
    for(const e of s.trace.slice(n))if(e.k=='in')E.push({k:'in',t:b.t,d:e.d,e:e.e,sl:e.sl,tp:e.tp});else if(e.k=='out')E.push({k:'out',t:b.t,why:e.why,y:e.y});else if(e.k=='mv')E.push({k:'mv',t:b.t,sl:e.sl})}}
  const Rr=R[key]||[];let j=0;
  for(;j<Math.max(Rr.length,E.length);j++){const a=Rr[j],b=E[j];if(!a||!b||a.k!==b.k)break;
   if(a.k=='mv'?Math.floor(a.t/ms)!==Math.floor(b.t/ms)||!gn(a.sl,b.sl):a.t!==b.t)break;
   if(a.k=='in'&&(a.d!==b.d||!gn(a.e,b.e)||!gn(a.sl,b.sl)||!gn(a.tp,b.tp)))break;if(a.k=='out'&&(a.why!==b.why||!gn(a.y,b.y)))break}
  const F=v=>v==null||isNaN(v)?String(v):+v.toFixed(4),f=e=>e?`${e.k} ${new Date(e.t).toISOString().slice(5,16)} `+(e.k=='in'?`${e.d>0?'MUA':'BÁN'} ${F(e.e)} cắt lỗ ${F(e.sl)}${e.tp!=null?' chốt lời '+F(e.tp):''}`:e.k=='out'?e.why+' '+F(e.y):'cắt lỗ '+F(e.sl)):'–';
  const vR=Rr.filter(e=>e.k=='in').length,vL=E.filter(e=>e.k=='in').length;tong[0]+=vL;tong[1]+=E.filter(e=>e.k=='out').length;tong[2]+=E.filter(e=>e.k=='mv').length;
  ok(`${key} (kênh ${c.n}/${c.x}, ${c.atr?'cắt lỗ '+c.atr+' ATR':'cắt lỗ theo kênh'}, ${c.rr?'chốt '+c.rr+'R':'gồng theo kênh'}, ${c.side=='both'?'mua và bán':'chỉ mua'}): Robot ${Rr.length} sự kiện (${vR} lần vào) khớp Lab ${E.length} (${vL} lần vào)`,
   vL>=3&&j===Rr.length&&j===E.length,vL<3?'quá ít lệnh để kiểm':`khác từ sự kiện thứ ${j+1}: Robot ${f(Rr[j])} | Lab ${f(E[j])} (trước đó: ${f(E[j-1])})`)}
 console.log(`  Lab tổng cộng: ${tong[0]} lần vào, ${tong[1]} lần thoát, ${tong[2]} lần dời cắt lỗ`);
 console.log(`\n${nOk} đạt, ${nBad} sai`);process.exit(nBad?1:0)})();
