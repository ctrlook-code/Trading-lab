// Thử số liệu của tab Giá trực tuyến (Sức mạnh xu hướng, Tương quan) và chế độ Phân tích của tab Lọc & tối ưu.
// Không cần mạng: nến Binance giả lập (các sản phẩm đi cùng nhau theo một nhân tố chung, một mã mới niêm yết thiếu nến
// và thiếu giờ, một mã không có trên Binance, một mã đã ngừng giao dịch (nến cũ 400 ngày), một mã giá rất nhỏ). Số trên màn hình được so với phép tính độc lập viết lại từ định nghĩa:
//   1. Sức mạnh xu hướng: độ dốc theo dao động 50 nến từng khung, chia trị tuyệt đối lớn nhất cột, cột TB, xếp theo cột,
//      “–” khi thiếu nến, số đo gốc khi bấm ô, báo mã không tải được.
//   2. Tương quan: hệ số Pearson trên tỷ suất log ghép theo thời gian mở nến (mã thiếu giờ), đổi khung và số nến;
//      mã đã ngừng giao dịch và mã mới niêm yết chưa đủ 12 nến bị bỏ, có báo đúng lý do. Biểu đồ: mã đã ngừng giao dịch,
//      mã giá rất nhỏ. Tìm kiếm: mã đã ngừng giao dịch không được xếp hạng; mã có bước giá lớn so với giá được báo đúng
//      bước giá (% giá), % số nến không đổi giá và đúng mức (chỉ nhắc / không đáng tin), mã thường không bị báo.
//   3. Phân tích: 9 tiêu chí (biên độ thường gặp và lớn nhất, biên độ trong ngày, tăng trưởng, tăng đều, sóng tăng/giảm,
//      sụt giảm, ngày giảm mạnh, tương quan TB hoặc với một mã, vị trí giá) và thứ tự xếp hạng, với hai bộ tùy chọn.
//   4. Hàm đếm sóng (waves) trên chuỗi giá tính tay.
// Dùng: node thu_gia.js /đường/dẫn/index.html   → thoát mã 1 nếu có mục sai
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const HTML=path.resolve(process.argv[2]||'index.html'),SRC=fs.readFileSync(HTML,'utf8');
let nOk=0,nBad=0;const ok=(ten,dk,ct)=>{if(dk)nOk++;else nBad++;console.log((dk?'✓ ':'✗ ')+ten+(dk||ct==null?'':' · '+ct))};
const vn=s=>{const m=String(s).replace(/−/g,'-').match(/[-+]?[\d.]+(,\d+)?/);return m?parseFloat(m[0].replace(/\./g,'').replace(',','.')):NaN};
const gan=(a,b,d)=>Math.abs(a-b)<=0.51*10**-d+1e-9;
/* Lấy nguyên văn một hàm trong index.html (đếm ngoặc) */
function ham(ten){const i=SRC.indexOf('function '+ten+'(');if(i<0)throw Error('không thấy hàm '+ten);let j=SRC.indexOf('{',i),d=0;
 for(;j<SRC.length;j++){if(SRC[j]=='{')d++;else if(SRC[j]=='}'&&--d==0)break}return SRC.slice(i,j+1)}
const waves=new Function(ham('waves')+';return waves')(),MT=require('./methods.js').loadMethods(HTML);

/* ----- Nến giả lập: mỗi sản phẩm = beta × nhân tố chung của khung + biến động riêng + xu hướng riêng ----- */
const TFMS={'1h':36e5,'4h':144e5,'1d':864e5,'1w':6048e5};
const SP={BTCUSDT:{b:1,tr:.002,p:60000},ETHUSDT:{b:.9,tr:.001,p:3000},SOLUSDT:{b:1.3,tr:-.003,p:150},XRPUSDT:{b:.4,tr:0,p:2},NEWCOINUSDT:{b:-.6,tr:.004,p:1},
 /* Mã đã ngừng giao dịch: nến cuối cách đây 400 ngày (Binance vẫn trả nến cũ) · mã giá rất nhỏ */
 OLDUSDT:{b:.5,tr:0,p:.5,old:400},TINYUSDT:{b:.7,tr:0,p:3.2e-6},
 /* Bước giá lớn so với giá: LUMP bước 0,00002 ở giá 0,01 (khoảng 0,2%: chỉ nhắc), STEP bước 0,00001 ở giá 0,0003 (khoảng 3%, như BTTC: không đáng tin) */
 LUMPUSDT:{b:.8,tr:0,p:.01,tk:2e-5},STEPUSDT:{b:.8,tr:0,p:3e-4,tk:1e-5}};
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const hs=s=>[...s].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
const NOW=Date.now(),CACHE={};
function chuoi(sym,tf){const k=sym+tf;if(CACHE[k])return CACHE[k];const ms=TFMS[tf],N=1100,sp=SP[sym],end=Math.floor((NOW-(sp.old||0)*864e5)/ms)*ms,c0=rng(hs('chung'+tf)),r=rng(hs(k));
 const g=f=>Math.sqrt(-2*Math.log(f()+1e-12))*Math.cos(2*Math.PI*f()),R=x=>sp.tk?+(Math.max(1,Math.round(x/sp.tk))*sp.tk).toPrecision(8):+x.toPrecision(8);let c=sp.p;const B=[];
 for(let i=0;i<N;i++){const t=end-(N-1-i)*ms,tr=sp.tr*Math.sin(i/70+hs(k)%7),o=c;c=R(o*Math.exp(tr+0.012*(sp.b*g(c0)+0.6*g(r))));
  B.push({t,o,h:R(Math.max(o,c)*(1+Math.abs(g(r))*.004)),l:R(Math.min(o,c)*(1-Math.abs(g(r))*.004)),c})}
 /* Mã mới niêm yết: 1 tuần chỉ có 30 nến, 1 ngày chỉ có 10 nến, 4 giờ chỉ có 200 nến, nến 1 giờ thiếu giờ (mỗi 5 nến mất 1) */
 let A=B;if(sym=='NEWCOINUSDT'){if(tf=='1w')A=B.slice(-30);else if(tf=='1d')A=B.slice(-10);else if(tf=='4h')A=B.slice(-200);else if(tf=='1h')A=B.filter((b,i)=>i%5)}
 return CACHE[k]=A}
const lay=(sym,tf,lim,end)=>chuoi(sym,tf).filter(b=>b.t<=end).slice(-lim);
/* Ngày ngừng giao dịch như app ghi (ngày/tháng/năm của nến cuối, giờ máy) */
const ngay=t=>{const d=new Date(t),q=v=>String(v).padStart(2,'0');return q(d.getDate())+'/'+q(d.getMonth()+1)+'/'+d.getFullYear()},dOld=tf=>ngay(chuoi('OLDUSDT',tf).slice(-1)[0].t);

/* ----- Phép tính độc lập ----- */
const xSlope=(B,N=50)=>{if(B.length<N+1)return null;const y=B.slice(-N).map(b=>Math.log(b.c));let sx=0,sy=0,sxy=0,sxx=0;y.forEach((v,x)=>{sx+=x;sy+=v;sxy+=x*v;sxx+=x*x});
 const sl=(N*sxy-sx*sy)/(N*sxx-sx*sx),r=B.slice(-N-1).map((b,i,a)=>i?Math.log(b.c/a[i-1].c):null).slice(1),m=r.reduce((a,b)=>a+b,0)/N,sd=Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/N);
 return sd>0?sl*(N-1)/(sd*Math.sqrt(N)):0};
const lr=B=>{const m=new Map();for(let i=1;i<B.length;i++)m.set(B[i].t,Math.log(B[i].c/B[i-1].c));return m};
function pearson(A,Z,min){const X=[],Y=[];for(const[t,x]of A)if(Z.has(t)){X.push(x);Y.push(Z.get(t))}const n=X.length;if(n<min)return null;
 const mx=X.reduce((a,b)=>a+b,0)/n,my=Y.reduce((a,b)=>a+b,0)/n;let a=0,b=0,c=0;for(let i=0;i<n;i++){a+=(X[i]-mx)*(Y[i]-my);b+=(X[i]-mx)**2;c+=(Y[i]-my)**2}return b>0&&c>0?a/Math.sqrt(b*c):null}
const PTS=b=>b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c];
/* Phân tích một sản phẩm theo định nghĩa ghi trong giải thích của từng tiêu chí */
function phanTich(B,o){const D=[];for(const b of B){const d=Math.floor(b.t/864e5),z=D[D.length-1];if(z&&z.d==d){z.h=Math.max(z.h,b.h);z.l=Math.min(z.l,b.l);z.c=b.c}else D.push({d,h:b.h,l:b.l,c:b.c})}
 const nd=D.length,N=Math.max(1,Math.min(o.n,nd)),a={nd};
 /* Biên độ: mọi cặp ngày p (đáy) và q (đỉnh) cách nhau dưới N ngày (chiều tăng: p ≤ q) */
 const bd=(p,q)=>D[q].h/D[p].l-1;let mx=-1;for(let p=0;p<nd;p++)for(let q=0;q<nd;q++)if(Math.abs(q-p)<N&&(o.dir!='up'||q>=p))mx=Math.max(mx,bd(p,q));
 const V=[];for(let e=N-1;e<nd;e++){let v=-1;for(let p=e-N+1;p<=e;p++)for(let q=e-N+1;q<=e;q++)if(o.dir!='up'||q>=p)v=Math.max(v,bd(p,q));V.push(v)}
 V.sort((x,y)=>x-y);const h=V.length>>1;a.amp=(V.length%2?V[h]:(V[h-1]+V[h])/2)*100;a.mx=mx*100;
 a.dr=D.reduce((s,d)=>s+d.h/d.l-1,0)/nd*100;
 const ch=D.slice(1).map((d,i)=>d.c/D[i].c-1);a.gr=(Math.pow(D[nd-1].c/D[0].c,1/(nd-1))-1)*100;a.tot=(D[nd-1].c/D[0].c-1)*100;
 a.dw=ch.filter(v=>v<=-o.dx/100).length;a.dwn=ch.length;a.dwW=Math.min(...ch)*100;
 let pk=0,dd=0;for(const b of B)for(const y of PTS(b)){pk=Math.max(pk,y);dd=Math.max(dd,1-y/pk)}a.dd=dd*100;a.eq=a.tot/Math.max(a.dd,.5);
 const W=D.slice(-N),lo=Math.min(...W.map(d=>d.l)),hi=Math.max(...W.map(d=>d.h));a.pos=hi>lo?(D[nd-1].c-lo)/(hi-lo)*100:50;
 const w=waves(B,o.wm,o.wx/100),tb=A=>A.reduce((s,x)=>s+x.g,0)/A.length;if(w.U.length&&w.W.length&&tb(w.W)<0)a.wv=tb(w.U)/-tb(w.W);
 return a}

(async()=>{
 console.log('— Hàm đếm sóng (tính tay)');
 {const B=[100,110,104,120,108,100,103,95,110].map((c,i)=>({t:i,o:c,h:c,l:c,c})),w=waves(B,'sw',.05),r=A=>A.map(x=>x.n+':'+x.g.toFixed(4)).join(' ');
  const U='1:0.1000 1:0.1538 1:0.1579',Wd='1:-0.0545 4:-0.2083';ok('Sóng theo giá đóng 5%: 3 sóng tăng, 2 sóng giảm (kể cả sóng đang chạy)',r(w.U)==U&&r(w.W)==Wd,`tăng ${r(w.U)} (đúng ${U}) · giảm ${r(w.W)} (đúng ${Wd})`);
  const C=[[10,11],[11,12],[12,11.5],[11.5,11],[11,10],[10,10.5],[10.5,10.5],[10.5,10]].map(([o,c],i)=>({t:i,o,c,h:Math.max(o,c),l:Math.min(o,c)})),v=waves(C,'cnt'),U2='2:0.2000 1:0.0500',W2='3:-0.1667 1:-0.0476';
  ok('Chuỗi nến tăng/giảm liên tiếp: nến đứng giá cắt chuỗi',r(v.U)==U2&&r(v.W)==W2,`tăng ${r(v.U)} (đúng ${U2}) · giảm ${r(v.W)} (đúng ${W2})`)}

 const br=await chromium.launch(),pg=await br.newPage({viewport:{width:390,height:800}}),E=[];pg.on('pageerror',e=>E.push(e.message));
 await pg.addInitScript(()=>{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x',1);localStorage.setItem('tl_corr',JSON.stringify({tf:'1h',n:500,pick:['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','NEWCOINUSDT','BADUSDT','OLDUSDT']}))}});
 await pg.route('**/*',r=>{const u=new URL(r.request().url()),q=u.searchParams;if(u.protocol==='file:')return r.continue();
  if(!u.host.includes('binance'))return r.abort();const sym=q.get('symbol'),J=(b,s=200)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(sym&&!SP[sym])return J({code:-1121,msg:'Invalid symbol.'},400);
  if(u.pathname=='/api/v3/klines'){const tf=q.get('interval');if(!TFMS[tf])return J({code:-1120,msg:'Invalid interval.'},400);
   return J(lay(sym,tf,+q.get('limit')||500,+q.get('endTime')||Infinity).map(b=>[b.t,String(b.o),String(b.h),String(b.l),String(b.c),'100',b.t+TFMS[tf]-1]))}
  if(u.pathname=='/api/v3/ticker/24hr'){const B=chuoi(sym||'BTCUSDT','1h').slice(-24),c=B[B.length-1].c;return J({symbol:sym,lastPrice:String(c),openPrice:String(B[0].o),highPrice:String(Math.max(...B.map(b=>b.h))),lowPrice:String(Math.min(...B.map(b=>b.l))),quoteVolume:'5000000',priceChangePercent:'1'})}
  if(u.pathname=='/api/v3/ticker/price')return J({symbol:sym,price:String(chuoi(sym,'1h').slice(-1)[0].c)});
  return r.abort()});
 await pg.goto('file://'+HTML);await pg.waitForTimeout(400);
 const W=ms=>pg.waitForTimeout(ms);

 console.log('— Tab Giá: Sức mạnh xu hướng');
 await pg.click('#tbLive');await pg.waitForFunction(()=>document.querySelector('#ltm td')&&document.querySelector('#lcm td'),null,{timeout:15000});await W(300);
 const XT=['1h','4h','1d','1w'],OKS=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','NEWCOINUSDT'],sh=s=>s.replace(/USDT$/,'');
 const bang=()=>pg.$$eval('#ltm tr',T=>T.map(t=>[...t.children].map(c=>c.textContent)));
 {const raw=XT.map(tf=>OKS.map(s=>xSlope(lay(s,tf,70,Infinity)))),sc=raw.map(c=>{const m=Math.max(...c.filter(v=>v!=null).map(Math.abs));return c.map(v=>v==null?null:v/m)}),
   tb=OKS.map((s,i)=>{const a=sc.map(c=>c[i]).filter(v=>v!=null);return a.reduce((x,y)=>x+y,0)/a.length}),col=[...sc,tb];
  const T=await bang(),sai=[],hien=v=>v==null?'–':String(Math.round(v*100)).replace('-','−');
  if(T[0].slice(1).join()!=='H1,H4,D1,W1,TB ▾')sai.push('tiêu đề '+T[0].join());
  const rows=T.slice(1),ord=rows.map(r=>r[0]),dung=[...OKS].sort((a,b)=>tb[OKS.indexOf(b)]-tb[OKS.indexOf(a)]).map(sh);
  if(ord.join()!==dung.join())sai.push('thứ tự theo TB '+ord+' · đúng '+dung);
  for(const r of rows){const i=OKS.map(sh).indexOf(r[0]);if(i<0){sai.push('dòng lạ '+r[0]);continue}
   col.forEach((c,j)=>{const v=c[i],u=r[j+1];if(v==null?u!=='–':!(u!=='–'&&Math.abs(vn(u)-v*100)<=0.51))sai.push(`${r[0]} ${j<4?XT[j]:'TB'}: app ${u} · đúng ${hien(v)}`)})}
  const lt=await pg.$eval('#lterr',e=>e.textContent);if(!/BAD/.test(lt))sai.push('không báo mã BADUSDT lỗi: '+lt);
  if(!lt.includes(`OLDUSDT đã ngừng giao dịch từ ${dOld('1h')}, đã bỏ khỏi bảng.`))sai.push('không báo mã OLDUSDT đã ngừng giao dịch (đúng từ '+dOld('1h')+'): '+lt);
  ok('Mỗi ô = độ dốc theo dao động 50 nến ÷ trị tuyệt đối lớn nhất cột; TB = trung bình các khung có số; xếp theo TB; mã mới thiếu nến để “–”; báo mã lỗi; mã đã ngừng giao dịch bị bỏ và có báo ngày',!sai.length,sai.slice(0,5).join(' | '));
  /* Bấm tên cột H4 để xếp theo H4, bấm một ô để xem số đo gốc */
  await pg.click('#ltm th[data-c="1"]');const T2=await bang(),o2=T2.slice(1).map(r=>r[0]),d2=[...OKS].sort((a,b)=>(sc[1][OKS.indexOf(b)]??-9)-(sc[1][OKS.indexOf(a)]??-9)).map(sh);
  const s2=[];if(o2.join()!==d2.join())s2.push('xếp theo H4: '+o2+' · đúng '+d2);
  /* Chỉ số data-i theo thứ tự app xếp (theo lĩnh vực) = thứ tự cột của bản đồ tương quan */
  const thuTu=(await pg.$$eval('#lcm tr:first-child th',T=>T.map(t=>t.textContent))).slice(1),i0=OKS.indexOf('SOLUSDT');
  await pg.click(`#ltm td[data-i="${thuTu.indexOf('SOL')}"][data-j="2"]`);const inf=await pg.$eval('#ltinfo',e=>e.textContent),m=inf.match(/dao động\s*([−\-]?[\d,]+)\s*σ/);
  if(!m||!gan(vn(m[1]),raw[2][i0],2))s2.push('số đo gốc SOL D1: '+inf+' · đúng '+raw[2][i0].toFixed(2));
  const rk=sc[2].filter(v=>v!=null&&v>sc[2][i0]).length+1;const nc=sc[2].filter(v=>v!=null).length;if(!inf.includes(`xếp ${rk}/${nc}`))s2.push('thứ hạng trong ô: '+inf+' · đúng '+rk+'/'+nc);
  await pg.click('#ltm th[data-c="4"]');
  ok('Bấm tên cột xếp theo cột đó; bấm ô hiện độ dốc gốc (σ) và thứ hạng',!s2.length,s2.join(' | '))}

 console.log('— Tab Giá: Tương quan');
 const ktra=async(tf,n,ten,hdD='BTC,ETH,XRP,SOL,NEWCOIN',moi)=>{const T=await pg.$$eval('#lcm tr',T=>T.map(t=>[...t.children].map(c=>c.textContent))),sai=[],hd=T[0].slice(1),SY=hd.map(h=>h+'USDT'),R=SY.map(s=>lr(lay(s,tf,n,Infinity)));
  /* App xếp theo lĩnh vực: BTC, ETH (lớn) → XRP → SOL; mã ngoài danh sách có sẵn xếp cuối */
  if(hd.join()!==hdD)sai.push('cột '+hd+' · đúng '+hdD);
  T.slice(1).forEach((r,i)=>r.slice(1).forEach((u,j)=>{const v=i==j?1:pearson(R[i],R[j],10);if(i==j?u!=='1':v==null?u!=='–':!gan(vn(u),v,2))sai.push(`${r[0]}–${hd[j]}: app ${u} · đúng ${v==null?'–':v.toFixed(2)}`)}));
  const er=await pg.$eval('#lcerr',e=>e.textContent);if(!/BADUSDT/.test(er))sai.push('không báo mã BADUSDT lỗi: '+er);
  if(!er.includes(`OLDUSDT đã ngừng giao dịch từ ${dOld(tf)}, đã bỏ khỏi bản đồ.`))sai.push('không báo mã OLDUSDT đã ngừng giao dịch (đúng từ '+dOld(tf)+'): '+er);
  if(moi&&!er.includes(moi))sai.push('không báo: '+moi+' · app: '+er);
  ok(ten,!sai.length,sai.slice(0,5).join(' | '))};
 await ktra('1h',500,'500 nến H1: hệ số Pearson trên tỷ suất log ghép theo giờ mở nến (mã mới thiếu giờ), đường chéo 1, mã lỗi và mã đã ngừng giao dịch bị bỏ và có báo');
 {const hd=(await pg.$$eval('#lcm tr:first-child th',T=>T.map(t=>t.textContent))).slice(1),i=hd.indexOf('ETH'),j=hd.indexOf('NEWCOIN');await pg.click(`#lcm td[data-i="${i}"][data-j="${j}"]`);const t=await pg.$eval('#lcinfo',e=>e.textContent);
  const A=lr(lay('ETHUSDT','1h',500,Infinity)),Z=lr(lay('NEWCOINUSDT','1h',500,Infinity)),n=[...A.keys()].filter(k=>Z.has(k)).length;
  ok('Bấm ô: ghi số nến chung và mức tương quan bằng chữ',t.includes(`tính trên ${n} nến chung`)&&/nghịch chiều/.test(t),t+' · đúng '+n+' nến chung, nghịch chiều')}
 await pg.selectOption('#lctf','4h');await pg.selectOption('#lcn','200');await pg.waitForFunction(()=>document.getElementById('lcst').hidden,null,{timeout:15000});await W(200);
 await ktra('4h',200,'Đổi sang 200 nến H4: tính lại đúng (mã mới chỉ có 200 nến H4)');
 await pg.selectOption('#lctf','1d');await pg.selectOption('#lcn','100');await pg.waitForFunction(()=>document.getElementById('lcst').hidden,null,{timeout:15000});await W(200);
 await ktra('1d',100,'Đổi sang 100 nến D1: mã mới niêm yết chỉ có 10 nến bị bỏ và có báo (không báo nhầm là mã không có trên Binance)','BTC,ETH,XRP,SOL','NEWCOINUSDT mới niêm yết, chưa đủ 12 nến D1, đã bỏ khỏi bản đồ.');
 {const er=await pg.$eval('#lcerr',e=>e.textContent);ok('Mã mới niêm yết không nằm trong câu “mã không có trên Binance”',!/NEWCOINUSDT[^.]*không có trên Binance|Không lấy được dữ liệu của:[^.]*NEWCOIN/.test(er),er)}

 console.log('— Tab Giá: biểu đồ mã đã ngừng giao dịch, mã giá rất nhỏ');
 await pg.click('#ltfB');await pg.click('#ltf [data-tf="1h"]');
 const moMa=async s=>{await pg.selectOption('#lsel','__cus');await pg.fill('#lcus',s);await pg.click('#lgo');await pg.waitForFunction(()=>!/Đang tải/.test(document.getElementById('lstat').textContent),null,{timeout:15000});await W(200);
  return pg.evaluate(()=>({st:document.getElementById('lstat').textContent,er:document.getElementById('lerr').textContent,px:document.getElementById('lpx').textContent,hl:document.getElementById('lhl').textContent}))};
 {const U=await moMa('OLDUSDT'),d=ngay(chuoi('OLDUSDT','1h').slice(-1)[0].t),sai=[];if(U.st!=='Đã ngừng giao dịch')sai.push('trạng thái: '+U.st);
  if(!U.er.includes(`OLDUSDT đã ngừng giao dịch trên Binance từ ${d}`))sai.push('lời báo: '+U.er+' · đúng từ '+d);
  ok('Biểu đồ mã đã ngừng giao dịch: trạng thái “Đã ngừng giao dịch”, báo ngày ngừng, không coi giá cũ là giá trực tiếp',!sai.length,sai.join(' | '))}
 {const U=await moMa('TINYUSDT'),c=chuoi('TINYUSDT','1h').slice(-1)[0].c,v=vn(U.px);
  ok('Mã giá rất nhỏ (cỡ 0,000004): giá hiện đủ chữ số có nghĩa (sai < 0,1%), không ghi 0',v>0&&Math.abs(v/c-1)<1e-3&&!/(^|[^\d,.])[−-]0([^\d,.]|$)/.test(U.hl),`app ${U.px} · đúng ${c} · cao/thấp ${U.hl}`)}

 console.log('— Lọc & tối ưu · Phân tích');
 await pg.click('#tbLoc');await W(200);
 const loc=async(o,lan)=>{await pg.evaluate(o=>{const S=(id,v)=>{const e=document.getElementById('f_'+id);if(e.type=='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));e.dispatchEvent(new Event('input',{bubbles:true}))};
   for(const [k,v] of Object.entries(o))S(k,v)},o)};
 await pg.click('#f_seg [data-m=tim]');
 if(await pg.$eval('#f_setup',e=>e.hidden))await pg.click('#f_setB');
 await loc({src:'list',list:[...OKS,'OLDUSDT'].join(', '),tf:'4h',n:500});const anL0=await pg.$eval('#f_filC',e=>e.hidden);await pg.click('#f_run');
 await pg.waitForFunction(()=>/Đã lọc/.test(document.getElementById('f_stat').textContent),null,{timeout:120000});
 ok('Tìm kiếm: khung “Bộ lọc” ẩn khi chưa có kết quả, hiện khi đã lọc xong',anL0&&!(await pg.$eval('#f_filC',e=>e.hidden)),'trước '+anL0);
 {const fl=await pg.$eval('#f_fail',e=>e.textContent);ok('Tìm kiếm có mã đã ngừng giao dịch: không xếp hạng, ghi “Không tải được: OLDUSDT (ngừng giao dịch từ '+dOld('4h')+')”',fl.includes(`OLDUSDT (ngừng giao dịch từ ${dOld('4h')})`),fl||'không ghi')}
 await pg.click('#f_seg [data-m=an]');await W(200);
 const CAT=['amp','dr','gr','eq','wv','dd','dw','cor','pos'],ASC={dd:1,dw:1,cor:1,pos:1};
 const thuAn=async(o,ten)=>{await loc({an_n:o.n,an_dir:o.dir,an_wm:o.wm,an_wx:o.wx,an_dx:o.dx,an_rm:o.rm,an_ref:o.ref||'BTCUSDT',an_f:false});await W(200);
  const B={};OKS.forEach(s=>B[s]=lay(s,'4h',500,Infinity));const A={};OKS.forEach(s=>A[s]=phanTich(B[s],o));
  const RT={};OKS.forEach(s=>RT[s]=lr(B[s]));OKS.forEach(s=>{if(o.rm=='sym')A[s].cor=s==o.ref?null:pearson(RT[s],RT[o.ref],20);
   else{const v=OKS.filter(q=>q!=s).map(q=>pearson(RT[s],RT[q],20)).filter(v=>v!=null);A[s].cor=v.length?v.reduce((a,b)=>a+b,0)/v.length:null}});
  const gt={amp:a=>a.amp,dr:a=>a.dr,gr:a=>a.gr,eq:a=>a.eq,wv:a=>a.wv,dd:a=>a.dd,dw:a=>a.dw-a.dwW/1e4,cor:a=>a.cor,pos:a=>a.pos},so={amp:2,dr:2,gr:3,eq:2,wv:2,dd:1,cor:2,pos:1};
  const sai=[];if(o.chan&&!OKS.some(s=>(A[s].nd-Math.min(o.n,A[s].nd)+1)%2==0))sai.push('bài thử: không mã nào có số khung chẵn');const nd=Math.max(...OKS.map(s=>A[s].nd)),S0=await pg.$eval('#f_anS',e=>e.textContent);if(!S0.includes(`Phân tích 5 sản phẩm · ${nd} ngày dữ liệu`))sai.push('dòng tóm tắt: '+S0);
  for(const c of CAT){await pg.selectOption('#f_an_c',c);await W(60);
   const L=await pg.$$eval('#f_an li[data-s]',L=>L.map(l=>({s:l.dataset.s,k:+l.querySelector('i').textContent,v:l.querySelector(':scope>b').textContent,d:l.querySelector('small').textContent})));
   const co=OKS.filter(s=>gt[c](A[s])!=null&&isFinite(gt[c](A[s])));
   if(L.map(x=>x.s).sort().join()!==co.sort().join())sai.push(`${c}: danh sách ${L.map(x=>x.s)} · đúng ${co}`);
   for(let i=1;i<L.length;i++){const u=gt[c](A[L[i-1].s]),v=gt[c](A[L[i].s]);if(ASC[c]?u>v+1e-9:u<v-1e-9)sai.push(`${c}: ${L[i-1].s} xếp trên ${L[i].s} sai chiều`)}
   for(const x of L){const a=A[x.s];if(c=='dw'){const m=x.v.match(/(\d+)\/(\d+)/);if(!m||+m[1]!==a.dw||+m[2]!==a.dwn)sai.push(`dw ${x.s}: app ${x.v} · đúng ${a.dw}/${a.dwn}`);continue}
    if(gt[c](a)==null){sai.push(`${c} ${x.s}: app ${x.v} · đúng là không xếp hạng`);continue}
    if(!gan(vn(x.v),gt[c](a),so[c]))sai.push(`${c} ${x.s}: app ${x.v} · đúng ${gt[c](a).toFixed(so[c])}`);
    if(c=='amp'){const m=x.d.match(/lớn nhất\s*([\d.,]+)%/);if(!m||!gan(vn(m[1]),a.mx,1))sai.push(`biên độ lớn nhất ${x.s}: ${x.d.slice(0,40)} · đúng ${a.mx.toFixed(1)}%`)}}}
  ok(ten,!sai.length,sai.slice(0,5).join(' | '))};
 await thuAn({n:20,dir:'all',wm:'sw',wx:5,dx:5,rm:'avg'},'Mặc định (20 ngày, mọi chiều, sóng 5%, giảm mạnh 5%, tương quan TB): 9 tiêu chí đúng số và đúng thứ tự');
 /* Số ngày trong 500 nến H4 đổi theo giờ chạy: chọn 11 hoặc 12 ngày để có mã với số khung chẵn (trung vị lấy trung bình hai phần tử giữa) */
 {const o={chan:1,dir:'up',wm:'cnt',wx:5,dx:3,rm:'sym',ref:'BTCUSDT'},ND=OKS.map(s=>phanTich(lay(s,'4h',500,Infinity),{...o,n:11}).nd),nC=ND.some(nd=>(nd-Math.min(11,nd)+1)%2==0)?11:12;
  await thuAn({...o,n:nC},`Tùy chọn khác (${nC} ngày: số khung chẵn để thử trung vị, chỉ chiều tăng, chuỗi nến, giảm mạnh 3%, tương quan với BTC): 9 tiêu chí đúng số và đúng thứ tự`)}

 console.log('— Tìm kiếm · bước giá lớn');
 await pg.click('#f_seg [data-m=tim]');if(await pg.$eval('#f_setup',e=>e.hidden))await pg.click('#f_setB');
 await loc({src:'list',list:'BTCUSDT, TINYUSDT, LUMPUSDT, STEPUSDT',tf:'4h',n:500});await pg.click('#f_run');
 await pg.waitForFunction(()=>/Đã lọc/.test(document.getElementById('f_stat').textContent)&&!/Đang/.test(document.getElementById('f_stat').textContent),null,{timeout:120000});
 {/* Đúng: bước giá = tk của mã giả lập (biết trước), % theo giá đóng nến cuối, nến không đổi giá = cao = thấp trong 300 nến cuối */
  const tkM=s=>{const B=lay(s,'4h',500,Infinity).slice(-300),c=B[B.length-1].c;return{pc:SP[s].tk/c*100,fl:B.filter(b=>b.h<=b.l).length/B.length}};
  const f2=v=>String(+v.toFixed(2)).replace('.',','),L=tkM('LUMPUSDT'),S=tkM('STEPUSDT'),t=await pg.$eval('#f_tick',e=>e.textContent),sai=[];
  if(!(L.pc>=.1&&L.pc<1&&L.fl<.2&&(S.pc>=1||S.fl>=.2)))sai.push(`bài thử: LUMP ${f2(L.pc)}% (${f2(L.fl*100)}% nến phẳng), STEP ${f2(S.pc)}% — không đúng mức cần thử`);
  const [d1,d2]=t.split('\n');
  if(!d1||!d1.startsWith('Bước giá lớn so với giá')||!d1.includes(`LUMPUSDT ${f2(L.pc)}%`)||/STEP|BTC|TINY/.test(d1))sai.push('dòng nhắc: '+d1+` · đúng LUMPUSDT ${f2(L.pc)}%`);
  const sS=`STEPUSDT ${f2(S.pc)}%`+(S.fl>=.2?` (${Math.round(S.fl*100)}% số nến không đổi giá)`:'');
  if(!d2||!d2.startsWith('Giá nhảy từng nấc lớn, kết quả chạy thử không đáng tin')||!d2.includes(sS)||/LUMP|BTC|TINY/.test(d2))sai.push('dòng không đáng tin: '+d2+' · đúng '+sS);
  if(t.split('\n')[2]!=='PP6, PP7: chi phí mỗi lệnh đã cộng bước giá của từng mã (0,1% + bước giá).')sai.push('dòng chi phí PP6, PP7: '+t.split('\n')[2]);
  ok('Tìm kiếm: báo đúng bước giá lớn (LUMP chỉ nhắc, STEP không đáng tin kèm % nến không đổi giá), BTC và mã giá rất nhỏ không bị báo; ghi PP6, PP7 đã cộng bước giá vào chi phí',!sai.length,sai.join(' | '));
  /* Ngay trên thẻ xếp hạng: STEP ghi “Không đáng tin: bước giá …%”, LUMP ghi “Bước giá …%”, mã thường không ghi; số hiện 0% không tô màu */
  {const C=await pg.$$eval('#f_tb .pc',L=>L.map(e=>[e.dataset.s,e.querySelector('.mt').innerText,[...e.querySelectorAll('b,.res')].filter(b=>/^[+−-]?0%$/.test(b.textContent.trim())&&/pos|neg/.test(b.className)).length])),
    g=x=>(C.find(c=>c[0]==x)||[,''])[1],sai=[];
   if(!g('STEPUSDT').startsWith(`Không đáng tin: bước giá ${f2(S.pc)}%`))sai.push('thẻ STEP: '+g('STEPUSDT').split('\n')[0]);
   if(!g('LUMPUSDT').startsWith(`Bước giá ${f2(L.pc)}%`))sai.push('thẻ LUMP: '+g('LUMPUSDT').split('\n')[0]);
   for(const x of ['BTCUSDT','TINYUSDT'])if(/Bước giá|Không đáng tin/.test(g(x)))sai.push('thẻ '+x+' bị ghi bước giá');
   const z=C.filter(c=>c[2]).map(c=>c[0]);if(z.length)sai.push('thẻ có số 0% tô màu: '+z.join(', '));
   /* Dữ liệu thử hiếm khi ra số làm tròn về 0%: thử thẳng hàm chọn màu của Tìm kiếm */
   const P=await pg.evaluate(()=>[clsP(-0.04,1),clsP(0.04,1),clsP(-0.3,1),clsP(0.3,1),clsP(-0.004),clsP(null)]);if(P.join()!==',,neg,pos,,')sai.push('clsP: '+JSON.stringify(P)+' · đúng ["","","neg","pos","",""]');
   ok('Tìm kiếm, thẻ xếp hạng: mã không đáng tin ghi ngay trên thẻ “Không đáng tin: bước giá …%” (STEP), mã bước giá lớn ghi “Bước giá …%” (LUMP), mã thường không ghi; số 0% không tô màu',!sai.length,sai.join(' | '))}
  /* “Thử trong Lab” PP6 với STEPUSDT: ô Chi phí = 0,1% + bước giá (làm tròn 0,01%), như khi chấm điểm */
  await pg.click('#f_tb [data-s=STEPUSDT]');await W(200);
  {/* Số PP6 trong bảng chi tiết = PP6 mặc định chạy độc lập với chi phí 0,1% + bước giá (tài khoản 10.000, dừng khi về 0) */
   const pp6=c=>{const B=lay('STEPUSDT','4h',500,Infinity),q={};MT.donch.params.forEach(z=>{q[z.k]=z.v});q.cost=c;const m=MT.donch.make(q,B[0].o);m.B=B;let e=1;
    for(let i=0;i<B.length;i++){m.cb=i+1;const b=B[i];for(const v of b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c]){if(Math.abs(v-m.x)>1e-12)m.feed(v);e=1+(m.real+m.fl)/q.capital;if(e<=0)return-100}}return(e-1)*100};
   const c1=+(0.1+Math.round(S.pc*100)/100).toFixed(2),a=pp6(c1),b=pp6(0.1),ui=await pg.$$eval('#f_detTb tr',T=>{const r=T.find(r=>/PP6/.test(r.cells[0].textContent));return r?r.cells[1].textContent:''});
   const v=parseFloat(ui.replace(/[−–]/g,'-').replace(/\./g,'').replace(',','.'));
   ok(`Tìm kiếm STEPUSDT: PP6 “Tổng lãi/lỗ” = chạy độc lập với chi phí ${f2(c1)}% (${a.toFixed(2)}%), không phải 0,1% (${b.toFixed(2)}%)`,Math.abs(v-a)<=0.006&&Math.abs(a-b)>0.02,'app '+ui)}
  await pg.selectOption('#f_detK','donch');await pg.click('#f_detB button[data-k]');await W(300);
  const cst=+(0.1+Math.round(S.pc*100)/100).toFixed(2),v=await pg.$eval('#p_cost',e=>+e.value);
  ok(`Tìm kiếm “Thử trong Lab” PP6 STEPUSDT: ô Chi phí = ${f2(cst)}% (0,1% + bước giá)`,v===cst,'app '+v);await pg.click('#tbLoc');await W(200)}
 await loc({src:'list',list:'BTCUSDT, TINYUSDT',tf:'4h',n:500});await pg.click('#f_run');
 await pg.waitForFunction(()=>/Đã lọc/.test(document.getElementById('f_stat').textContent)&&!/Đang/.test(document.getElementById('f_stat').textContent),null,{timeout:120000});
 {const v=await pg.$eval('#f_tick',e=>[e.textContent,getComputedStyle(e).display]);ok('Tìm kiếm không có mã bước giá lớn: dòng báo trống và ẩn',v[0]===''&&v[1]=='none',v.join(' · '))}
 ok('Không lỗi JS',!E.length,E.join(' | '));await br.close();
 console.log(`\n${nOk} đạt · ${nBad} sai`);process.exit(nBad?1:0)})().catch(e=>{console.log('✗ LỖI: '+e.stack);process.exit(1)});
