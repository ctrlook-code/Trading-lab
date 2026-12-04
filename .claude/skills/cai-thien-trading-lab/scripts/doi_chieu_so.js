// Đối chiếu số của Tối ưu và Danh mục với cách Lab chạy mô phỏng (cùng nến, cùng thông số, tính lại độc lập).
// Đây là những con số dùng để quyết định (lãi/năm, sụt giảm, rủi ro đặt cho Robot); từng có lỗi thổi phồng lãi lưới (+34%/năm thay vì khoảng +21%).
// Phần 1 (Node): lấy nguyên văn các hàm chạy thử trong index.html (Tối ưu: sim, simW; Danh mục: pp6, pp6Cash, grid, stat) và hằng số của chúng,
//   chạy trên nến giả lập nhiều chế độ giá, so với:
//   · Lab: METHODS[k].make với vốn thật (lưới: số lượng mỗi lệnh thật, không dùng mẹo co giãn theo vốn), phí 0,05% mỗi lần khớp như dòng “Phí ước tính” của Lab,
//     kiểm tra tiền mặt tính lại từ các lệnh đang mở, báo cháy khi tài khoản về 0;
//   · chỉ số tính lại từ đường vốn (lãi/năm, sụt giảm, từng năm, phần trong mẫu / 12 tháng cuối);
//   · tính chất bắt buộc của dòng Spot (tiền mặt không âm; một sản phẩm, rủi ro nhỏ thì trùng PP6 thường).
// Phần 2 (trình duyệt, nến Binance giả lập): Danh mục chạy thật trong app → số hiện trên màn hình khớp phép tính độc lập
//   (gộp tài khoản, phần lưới, dò rủi ro cho Robot); Tối ưu Riêng PP6 → số hiện khớp sim, “Áp vào Lab” điền đúng thông số và giả định.
//   Mã đã ngừng giao dịch (Binance vẫn trả nến cũ): Tối ưu bỏ qua và ghi ngày ngừng, Danh mục dừng và nhắc bỏ mã.
//   Mã bước giá lớn so với giá (kiểu BTTC): Tối ưu Riêng và Danh mục báo “không đáng tin” kèm bước giá (% giá),
//   độ tin cậy của Tối ưu Riêng tối đa 1 chấm; mã thường không bị báo.
// Dùng: node doi_chieu_so.js /đường/dẫn/index.html   → thoát mã 1 nếu có chỗ lệch
const fs=require('fs'),path=require('path');const {loadMethods,feedBars}=require('./methods.js');
const HTML=path.resolve(process.argv[2]||'index.html'),SRC=fs.readFileSync(HTML,'utf8'),M=loadMethods(HTML);
let nOk=0,nBad=0;const ok=(ten,dk,ct)=>{if(dk)nOk++;else nBad++;console.log((dk?'✓ ':'✗ ')+ten+(dk||ct==null?'':' · lệch: '+ct))};
const gan=(a,b,e=1e-9)=>a===b||Math.abs(a-b)<=e*Math.max(1,Math.abs(a),Math.abs(b));
/* So hai đối tượng số theo danh sách khóa, trả về chỗ lệch đầu tiên */
const lech=(A,B,ks,e)=>{for(const k of ks){const a=A[k],b=B[k];if(a&&typeof a=='object'){for(const y of new Set([...Object.keys(a),...Object.keys(b||{})]))if(!gan(a[y],(b||{})[y],e))return k+'['+y+'] '+a[y]+' ≠ '+(b||{})[y]}
 else if(!gan(a,b,e))return k+' '+a+' ≠ '+b}return null};

/* ===== Lấy nguyên văn hàm và hằng số của app (khối Tối ưu và khối Danh mục) ===== */
const MOC_T=SRC.indexOf('Tab Lọc & tối ưu: chế độ hiển thị'),MOC_D=SRC.indexOf('chế độ Danh mục: PP6 Donchian');
if(MOC_T<0||MOC_D<0)throw Error('Không tìm thấy khối Tối ưu hoặc Danh mục trong '+HTML);
function ham(tu,ten){const a=SRC.indexOf('function '+ten+'(',tu);if(a<0)throw Error('Không tìm thấy hàm '+ten);
 let d=0;for(let j=SRC.indexOf('{',SRC.indexOf(')',a));j<SRC.length;j++){if(SRC[j]=='{')d++;else if(SRC[j]=='}'&&!--d)return SRC.slice(a,j+1)}}
const dong=(tu,dau)=>{const a=SRC.indexOf(dau,tu);if(a<0)throw Error('Không tìm thấy '+dau);return SRC.slice(a,SRC.indexOf('\n',a))};
const CG=ham(0,'cashG');/* lưới spot (PP1, PP4): make bỏ lệnh mua khi thiếu tiền mặt */
const OPT=new Function('METHODS',[CG,dong(MOC_T,'const DAY='),dong(MOC_T,'const PTS='),ham(MOC_T,'sim'),ham(MOC_T,'simW'),'return{sim,simW}'].join('\n'))(M);
const DM=new Function('METHODS',[CG,dong(MOC_D,'const DAY='),dong(MOC_D,'const PTS='),...['pp6','pp6Cash','grid','stat'].map(f=>ham(MOC_D,f)),'return{pp6,pp6Cash,grid,stat}'].join('\n'))(M);

/* ===== Hằng số và cách chạy của Lab, viết độc lập với code của Tối ưu / Danh mục ===== */
const DAY=864e5,YR=365.25*DAY,H4=144e5,PHI=0.0005;/* phí 0,05% mỗi lần khớp = 0,1%/vòng (dòng “Phí ước tính” của Lab) */
const nam=t=>new Date(t).getUTCFullYear(),thuong=k=>{const q={};M[k].params.forEach(z=>{q[z.k]=z.v});return q};
/* Nến H4 giả lập: bước ngẫu nhiên có xu hướng đổi theo từng đoạn (tăng, giảm, đi ngang), đủ để có cháy, hết vốn, cắt lỗ, chốt lời */
function nen(seed,n,p0,t0,ms=H4){let s=seed>>>0;const r=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(r()+1e-12))*Math.cos(2*Math.PI*r());const B=[];let c=p0,tr=0,v=0.012;
 for(let i=0;i<n;i++){if(i%250==0){tr=[-0.0025,-0.001,0,0,0.001,0.0025][Math.floor(r()*6)];v=0.006+r()*0.016}
  const o=c;c=o*Math.exp(tr+v*g());const h=Math.max(o,c)*(1+Math.abs(g())*v*0.5),l=Math.min(o,c)*(1-Math.abs(g())*v*0.5);B.push({t:t0+i*ms,o,h,l,c})}
 return B}
/* Lab chạy theo tài khoản (PP6, PP7): đường vốn sau từng nến và số lệnh đã đóng */
/* Lab theo tài khoản: cháy (lãi/lỗ cả thả nổi làm tài khoản về 0) thì dừng tại điểm giá đó như trackTouch; từ đó tài khoản = 0 */
function labTK(k,q,B){const s=M[k].make(q,B[0].o);s.B=B;const E=[],N=[],PT=b=>b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c];let ch=-1;
 B.forEach((b,i)=>{if(ch<0){s.cb=i+1;for(const v of PT(b))if(Math.abs(v-s.x)>1e-12){s.feed(v);if(q.capital+s.real+s.fl<=0){ch=i;break}}}
  E.push(ch<0?q.capital+s.real+s.fl:0);N.push(s.cyc)});return{E,N,ch}}
/* Chỉ số theo tài khoản, tính lại từ đường vốn: trong mẫu (trước tS) và 12 tháng cuối */
function chiSoTK(B,E,N,cap,tS,ch=-1){const iS=B.findIndex(b=>b.t>=tS),eS=iS>0?E[iS-1]:cap;let pk=cap,dI=0,pk2=eS,dO=0;
 E.forEach((e,i)=>{if(i<iS){pk=Math.max(pk,e);dI=Math.max(dI,1-e/pk)}else{pk2=Math.max(pk2,e);dO=Math.max(dO,pk2>0?1-e/pk2:1)}});
 /* Cháy: các năm sau năm cháy không còn tài khoản nên không có số; số lệnh dừng ở lúc cháy */
 const yI=(tS-B[0].t)/YR,cI=eS>0?Math.pow(eS/cap,1/yI)-1:-1,yr={},nC=ch<0?B.length:ch+1;let e0=cap;
 B.forEach((b,i)=>{if(i<nC&&(i==nC-1||nam(B[i+1].t)!==nam(b.t))){yr[nam(b.t)]=E[i]/e0-1;e0=E[i]}});
 const bI=ch>=0&&ch<iS?1:0;
 return{cI,dI,rO:eS>0?E[E.length-1]/eS-1:-1,dO,nI:bI?N[ch]:iS>0?N[iS-1]:0,nT:N[nC-1],sc:cI/Math.max(dI,0.05),yr,bI,bO:ch>=iS?1:0}}
/* Lưới: một chu kỳ chạy bằng Lab với số lượng mỗi lệnh thật (vốn C × f ÷ số lệnh tối đa ÷ giá đầu chu kỳ), phí như Lab.
   Lưới spot (PP1, PP4): Vốn tài khoản của Lab = C, thiếu tiền mặt thì make bỏ lệnh mua, chạy tiếp; het = có lệnh bị bỏ.
   Lưới CFD: kiểm tra tiền mặt tính lại từ các lệnh đang mở; hết vốn thì dừng ở mức hiện tại (tính cả đoạn giá vừa làm hết vốn);
   kieu 'tw' = như Tối ưu (CFD được dùng tới mức đòn bẩy f), 'dm' = như Danh mục (có mức dừng khi lỗ) */
function chuKy(k,p,f,Bc,kieu,dung=0,C=10000){const two=k=='bothgrid',lot=k!=='infinity',sp=k=='buygrid'||k=='buyrb',q=thuong(k),a=Bc[0].o;
 if(lot){Object.assign(q,{mode:'pct',cap:sp?C:0,step:p.step,max:p.max});q.qty=C*f/((two?2:1)*p.max*a)}else Object.assign(q,{mode:'pct',capital:C,step:p.step,split:p.split});
 const s=M[k].make(q,a);s.B=Bc;let nl=0,fee=s.V?s.V*PHI:0,e=1,pk=1,dd=0,chay=0,het=0,dg=0,off=false;const P=[];
 Bc.forEach((b,t)=>{s.cb=t+1;
  if(!(kieu=='dm'&&off))for(const v of b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c]){if(Math.abs(v-s.x)>1e-12)s.feed(v);for(;nl<(s.log||[]).length;nl++)fee+=(s.log[nl].q||0)*s.log[nl].x*PHI;
   if(off)continue;const ee=1+(s.real+s.fl-fee)/C;let von=0;for(const o of s.open.values())von+=o.e*q.qty;
   if(ee<=0){e=0;dd=1;chay=1;off=true}
   else if(kieu=='dm'&&dung>0&&ee<=1-dung){e=ee;dg=1;off=true}
   else if(lot&&!sp&&von>(kieu=='dm'?1:Math.max(1,f))*C*ee){het=1;off=true;e=ee;pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}
   else{e=ee;pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}
   if(off&&kieu=='dm')break}
  if(kieu=='dm'){let x=0;if(!off)for(const o of s.open.values())x+=q.qty*b.c;P.push([e,x/C])}});
 if(sp&&s.cs>0)het=1;return{e,dd,chay,het,dg,n:s.cyc,P}}
function luoiTW(k,p,f,B,tS){const W=90*DAY,ms=B[1].t-B[0].t,L=[];let i=0;
 while(i<B.length){const w=Math.floor((B[i].t-tS)/W);let j=i;while(j<B.length&&Math.floor((B[j].t-tS)/W)===w)j++;
  const z=chuKy(k,p,f,B.slice(i,j),'tw');L.push({w,y:nam(B[i].t),d:(B[j-1].t+ms-B[i].t)/YR,r:z.e-1,dd:z.dd,b:z.chay,v:z.het,n:z.n});i=j}
 const I=L.filter(x=>x.w<0),O=L.filter(x=>x.w>=0),pr=A=>A.reduce((a,x)=>a*(1+x.r),1),yI=I.reduce((a,x)=>a+x.d,0),gI=pr(I),yr={};
 for(const x of L)yr[x.y]=(1+(yr[x.y]??0))*(1+x.r)-1;const cI=yI>0&&gI>0?Math.pow(gI,1/yI)-1:-1,dI=Math.max(0,...I.map(x=>x.dd)),S=(A,k)=>A.reduce((a,x)=>a+x[k],0);
 return{cI,dI,rO:pr(O)-1,dO:Math.max(0,...O.map(x=>x.dd)),nI:S(I,'n'),bI:S(I,'b'),bO:S(O,'b'),vI:S(I,'v'),vO:S(O,'v'),sc:cI/Math.max(dI,0.05),yr}}
/* Lưới của Danh mục: chu kỳ 90 ngày tính từ nến đầu chu kỳ, vốn nhân dồn qua các chu kỳ */
function luoiDM(k,step,max,dung,B){const W=90*DAY,P=[];let cap=1,i=0,st=0,ch=0,ov=0;
 while(i<B.length){let j=i;while(j<B.length&&B[j].t<B[i].t+W)j++;const z=chuKy(k,{step,max},1,B.slice(i,j),'dm',dung);
  z.P.forEach(([e,x])=>P.push([cap*e-1,cap*x]));cap*=z.e;st+=z.dg;ch+=z.chay;ov+=z.het;i=j}
 return{P,stops:st,burns:ch,ov}}
/* Chỉ số của một đường vốn (Danh mục), tính lại */
function chiSo(T,E){let pk=E[0],dd=0;for(const e of E){pk=Math.max(pk,e);dd=Math.max(dd,pk>0?1-e/pk:1)}const yr={};let e0=E[0];
 T.forEach((t,i)=>{if(i==T.length-1||nam(T[i+1])!==nam(t)){yr[nam(t)]=E[i]/e0-1;e0=E[i]}});const y=(T[T.length-1]-T[0])/YR,L=E[E.length-1];
 return{c:L>0?Math.pow(L/E[0],1/y)-1:-1,dd,yr,worst:Math.min(...Object.values(yr))}}

/* ===== Phần 1: so trong Node ===== */
const T0=Date.UTC(2023,0,1),NB=5600;/* khoảng 2,6 năm H4 */
const BS=[nen(11,NB,100,T0),nen(29,NB,2000,T0),nen(57,NB,0.5,T0),nen(83,NB,30,T0)];
/* Thêm một chuỗi có giá nhảy vọt (giá mở cách giá đóng trước 50–70%) để lưới CFD cháy trong một bước giá */
const soc=(B,G)=>{let f=1;return B.map((b,i)=>{for(const [j,x] of G)if(i==j)f*=x;return{t:b.t,o:b.o*f,h:b.h*f,l:b.l*f,c:b.c*f}})},BG=[...BS,soc(BS[0],[[1080,1.6],[2700,0.5],[4500,1.7]])];
const tSo=B=>Math.floor((B[B.length-1].t+H4-YR)/DAY)*DAY;
console.log('— Tối ưu theo tài khoản (PP6, PP7) so với Lab');
{/* Hai cấu hình cuối có chi phí cộng thêm lớn (như mã bước giá lớn): mỗi lệnh lỗ gấp nhiều lần rủi ro, tài khoản cháy */
 const CF=[['donch',{n:30,x:15,atr:1.5,rr:3}],['donch',{n:10,x:5,atr:3,rr:0}],['donch',{n:55,x:30,atr:2,rr:5}],['crt',M.crt.opt.ref],['crt',{pat:'both',b2w:1,rr:2,b1:0.5,ema:0}],
  ['donch',{n:10,x:5,atr:0.5,rr:2},20],['crt',{pat:'both',b2w:1,rr:2,b1:0.25,ema:0},6]];
 for(const [k,p,ex] of CF){let bad=null,n=0,bn=0;
  for(const B of BS){const tS=tSo(B),q=thuong(k);Object.assign(q,M[k].opt.fix,p);if(ex)q.cost=+(q.cost+ex).toFixed(2);const{E,N,ch}=labTK(k,q,B),A=OPT.sim(k,p,B,tS,null,ex),X=chiSoTK(B,E,N,q.capital,tS,ch);n+=X.nT;bn+=X.bI+X.bO;
   bad=bad||lech(A,X,['cI','dI','rO','dO','nI','nT','sc','yr','bI','bO'])}
  ok(`${k} ${JSON.stringify(p)}${ex?' chi phí +'+ex+'%':''}: lãi/năm, sụt giảm, 12 tháng cuối, từng năm, số lệnh${ex?', cháy':''} khớp Lab (${n} lệnh / 4 sản phẩm${ex?', cháy '+bn+'/4':''})`,!bad&&n>0&&(!ex||bn>0),bad||(n?'không có lần cháy nào':'không có lệnh nào'))}}

console.log('— Tối ưu lưới (PP1–PP5, chu kỳ 90 ngày) so với Lab dùng số lượng thật');
{const CF=[['buygrid',{step:1,max:20},[0.25,0.5,1]],['buygrid',{step:0.5,max:80},[1]],['buyrb',{step:2,max:10},[0.5,1]],['sellgrid',{step:1,max:20},[0.5,1,3]],
  ['bothgrid',{step:1.5,max:15},[1,2,3]],['bothgrid',{step:0.5,max:60},[3]],['infinity',{step:1,split:70},[null]],['infinity',{step:3,split:90},[null]]];
 let tong={b:0,v:0};
 for(const [k,p,fs] of CF){let bad=null,b=0,v=0;
  for(const B of BG){const tS=tSo(B),R=OPT.simW(k,p,B,tS,fs);
   fs.forEach((f,z)=>{const X=luoiTW(k,p,f,B,tS);b+=X.bI+X.bO;v+=X.vI+X.vO;const d=lech(R[z],X,['cI','dI','rO','dO','nI','bI','bO','vI','vO','sc','yr'],1e-7);if(d&&!bad)bad='f='+f+': '+d})}
  tong.b+=b;tong.v+=v;ok(`${k} ${JSON.stringify(p)} vốn ${fs.map(f=>f==null?'–':f*100+'%').join('/')}: khớp trên 5 chuỗi giá (${b} chu kỳ cháy, ${v} chu kỳ hết vốn)`,!bad,bad)}
 ok(`Bộ thử có cả chu kỳ cháy (${tong.b}) và chu kỳ hết tiền mặt (${tong.v}), nên hai quy tắc này được kiểm thật`,tong.b>0&&tong.v>0)}

console.log('— Tìm kiếm (chấm điểm từng sản phẩm, thông số mặc định) so với Lab');
{const MOC_K=SRC.indexOf('Tab Lọc sản phẩm: tải nến lịch sử');if(MOC_K<0)throw Error('Không tìm thấy khối Tìm kiếm');
 const TK=new Function('METHODS',[CG,dong(0,'const PTS='),dong(MOC_K,'const GC='),ham(MOC_K,'params'),ham(MOC_K,'test'),'return{test,GC}'].join('\n'))(M);
 let bad=null,nb=0,nv=0,n=0;
 /* ex: chi phí cộng thêm cho mã bước giá lớn (PP6, PP7: chi phí = 0,1% + ex; lưới không có ô Chi phí nên không đổi) */
 for(const k of Object.keys(M))for(const step of [0.5,1,3])for(const ex of [0,0.47])for(const B of BG){const A=TK.test(k,B,step,ex);let X;n++;
  if(M[k].opt.win){const q0=thuong(k),z=k=='infinity'?chuKy(k,{step,split:q0.split},null,B,'dm',0,q0.capital):chuKy(k,{step,max:TK.GC.max},1,B,'dm');
   X={rc:(z.e-1)*100,dd:z.dd*100,burn:!!z.chay,over:!!z.het,cy:z.n};nb+=z.chay;nv+=z.het}
  else{/* PP6, PP7: thông số mặc định, chi phí như khi tối ưu; tài khoản theo từng điểm giá, cháy khi về 0 */
   const q=thuong(k);if('mode' in q)q.mode='pct';q.step=step;q.cost=+(M[k].opt.fix.cost+ex).toFixed(2);const s=M[k].make(q,B[0].o);s.B=B;let e=1,pk=1,dd=0,dead=false;
   for(let i=0;i<B.length&&!dead;i++){s.cb=i+1;for(const v of B[i].c>=B[i].o?[B[i].o,B[i].l,B[i].h,B[i].c]:[B[i].o,B[i].h,B[i].l,B[i].c]){if(Math.abs(v-s.x)>1e-12)s.feed(v);
    e=1+(s.real+s.fl)/q.capital;if(e<=0){dead=true;e=0;dd=1;break}pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}}
   X={rc:(e-1)*100,dd:dd*100,burn:dead,over:false,cy:s.cyc}}
  if(!bad){if(A.e)bad=`${k} ${step}%: lỗi ${A.e}`;else{const d=lech(A,X,['rc','dd','cy'],1e-7);if(d||A.burn!==X.burn||A.over!==X.over)bad=`${k} ${step}% (cộng chi phí ${ex}%): ${d||'cháy/hết vốn '+A.burn+'/'+A.over+' ≠ '+X.burn+'/'+X.over}`}}}
 ok(`Tìm kiếm: lãi/lỗ, sụt giảm, số lần cắt/đóng lệnh, cháy, hết vốn của 7 phương pháp khớp Lab, kể cả PP6, PP7 có cộng bước giá vào chi phí (${n} lượt, ${nb} lần cháy, ${nv} lần hết vốn)`,!bad&&nv>0,bad||'bộ thử không có lần hết vốn')}
console.log('— Danh mục: lưới, PP6, Spot, chỉ số');
{let bad=null,st=0,bu=0,ov=0;
 for(const [k,step,max,dung] of [['buyrb',4,40,0.25],['buygrid',1,20,0],['buygrid',0.5,60,0.1],['buyrb',2,10,0]])for(const B of BS){
  const A=DM.grid(B,k,step,max,dung),X=luoiDM(k,step,max,dung,B);st+=A.stops;bu+=A.burns;ov+=A.ov;
  if(!bad){if(A.stops!==X.stops||A.burns!==X.burns||A.ov!==X.ov)bad=`${k} ${step}%: dừng/cháy/hết vốn ${A.stops}/${A.burns}/${A.ov} ≠ ${X.stops}/${X.burns}/${X.ov}`;
   else B.forEach((b,i)=>{const a=A.P.get(b.t),x=X.P[i];if(!bad&&!(gan(a[0],x[0],1e-7)&&gan(a[1],x[1],1e-7)))bad=`${k} ${step}% nến ${i}: [${a}] ≠ [${x}]`})}}
 ok(`Lưới Danh mục (chu kỳ 90 ngày, mức dừng, hết tiền mặt, phí): lãi/lỗ và giá trị đang giữ từng nến khớp Lab (${st} lần dừng, ${bu} cháy, ${ov} hết vốn)`,!bad&&st>0&&ov>0,bad||'bộ thử thiếu lần dừng hoặc hết vốn')}
{/* So hai cách chạy lưới của app với nhau: Danh mục (không mức dừng) và Tối ưu (f = 100%), cùng mốc chu kỳ */
 let mx=0;for(const B of BS)for(const [k,s,m] of [['buyrb',4,40],['buygrid',1,20]]){const a=DM.grid(B,k,s,m,0),b=OPT.simW(k,{step:s,max:m},B,B[0].t,[1])[0];mx=Math.max(mx,Math.abs((1+a.P.get(B[B.length-1].t)[0])/(1+b.rO)-1))}
 ok(`Lưới Danh mục (không mức dừng) và lưới Tối ưu (vốn 100%) cùng thông số cho cùng kết quả cả giai đoạn`,mx<1e-9,(mx*100).toFixed(4)+'%')}
{let bad=null,n=0;
 for(const [p,risk] of [[M.donch.opt.ref,1],[{n:20,x:10,atr:2,rr:0},2.5],[{n:55,x:20,atr:3,rr:2},0.5]])for(const B of BS){
  const A=DM.pp6(B,p,risk),q=thuong('donch');Object.assign(q,{side:'buy',ent:'stop',hold:0,capital:10000,cost:0.1},p,{risk});
  const s=M.donch.make(q,B[0].o);s.B=B;feedBars(s,B,(s,i)=>{if(bad)return;let x=0;for(const o of s.open.values())x+=o.q*B[i].c;const a=A.P.get(B[i].t);
   if(!(gan(a[0],(s.real+s.fl)/1e4,1e-9)&&gan(a[1],x/1e4,1e-9)))bad=`nến ${i}: [${a}] ≠ [${(s.real+s.fl)/1e4},${x/1e4}]`});
  n+=s.cyc;if(!bad&&A.n!==s.cyc)bad=`số lệnh ${A.n} ≠ ${s.cyc}`}
 ok(`PP6 Danh mục (chỉ mua, lệnh chờ, phí 0,1%) khớp Lab vốn 10.000 từng nến (${n} lệnh)`,!bad&&n>0,bad)}
{/* Spot, một sản phẩm, rủi ro nhỏ: tiền mặt không thiếu và chỉ có một lệnh mỗi lúc nên phải trùng PP6 thường */
 let bad=null;for(const ex of [0,0.47])for(const B of BS){const T=B.map(b=>b.t),A=DM.pp6Cash(['X'],{X:B},T,M.donch.opt.ref,0.5,()=>[0,0],0,ex?{X:ex}:{}),R=DM.pp6(B,M.donch.opt.ref,0.5,ex);
  if(A.cut||A.drop)bad=bad||`thiếu tiền mặt ${A.cut}/${A.drop}`;for(const t of T){const a=A.P.X.get(t),r=R.P.get(t);if(!bad&&!(gan(a[0],r[0],1e-9)&&gan(a[1],r[1],1e-9)))bad=`chi phí +${ex}%: [${a}] ≠ [${r}]`}}
 {const B=BS[0],a=DM.pp6(B,M.donch.opt.ref,0.5,0.47),b=DM.pp6(B,M.donch.opt.ref,0.5),z=B[B.length-1].t;if(!bad&&gan(a.P.get(z)[0],b.P.get(z)[0],1e-9))bad='cộng 0,47% vào chi phí mà kết quả PP6 không đổi'}
 ok('Spot một sản phẩm, rủi ro 0,5%: trùng PP6 (rủi ro tính trên tổng tài sản = số dư khi chỉ có một lệnh), kể cả khi chi phí cộng bước giá',!bad,bad)}
{/* Spot nhiều sản phẩm, rủi ro cao, có phần lưới 30% vốn: tiền mặt của PP6 (vốn − phần lưới + lãi/lỗ − giá trị đang giữ, đã tính phí bán) không âm ở mọi mốc,
    tiền mặt của cả tài khoản cũng vậy (phần lưới tự giữ trong phần vốn của nó), nên vốn dùng không quá 100% */
 const D=['A','B','C','D'],B={},g=DM.grid(BS[2],'buyrb',4,40,0.25),wg=0.3;D.forEach((s,i)=>B[s]=BS[i]);const T=BS[0].map(b=>b.t);
 const gAt=t=>{const v=g.P.get(t);return v?[wg*v[0],wg*v[1]]:[0,0]};let am=0,at=0,cut=0,drop=0,mx=0;
 for(const r of [1,3,5]){const A=DM.pp6Cash(D,B,T,{n:20,x:10,atr:1.5,rr:0},r,gAt,wg);cut+=A.cut;drop+=A.drop;
  for(const t of T){const[pg,xg]=gAt(t);let c=1-wg,e=1+pg,h=xg;for(const s of D){const v=A.P[s].get(t);c+=v[0]-v[1];e+=v[0];h+=v[1]}mx=Math.max(mx,h/e);am=Math.min(am,c);at=Math.min(at,(e-h)/e)}}
 ok(`Spot nhiều sản phẩm + lưới 30%: tiền mặt không âm ở mọi mốc, phần vốn lưới để riêng (vốn dùng cao nhất ${(mx*100).toFixed(0)}%, ${cut} lệnh mua thiếu, ${drop} lần bỏ lệnh)`,am>=-1e-9&&at>=-0.002&&cut>0,am<-1e-9||at<-0.002?`tiền mặt PP6 ${am} · cả tài khoản ${at}`:'bộ thử không có lần thiếu tiền mặt')}
{let bad=null;for(const B of BS){const T=B.map(b=>b.t).filter((_,i)=>i%6==0),E=T.map((_,i)=>1+0.3*Math.sin(i/40)+i/2000);E[50]=0.2;const a=DM.stat(T,E),x=chiSo(T,E);bad=bad||lech(a,x,['c','dd','worst','yr'])}
 ok('Chỉ số Danh mục (lãi/năm, sụt giảm, từng năm, năm tệ nhất) khớp phép tính lại',!bad,bad)}

/* Lời báo bước giá khi đã cộng vào chi phí (hàm nguyên văn ở script đầu, số viết thẳng): mã đã cộng chỉ hiện ở dòng chi phí,
   mã chưa cộng (lưới) vẫn có lời nhắc, mã không đáng tin vẫn có lời báo */
{const i0=SRC.indexOf('const tickC='),i1=SRC.indexOf('\n',SRC.indexOf('function tickLine('));
 const F=new Function('fmt','tickS',SRC.slice(i0,SRC.indexOf('\n',i1+1))+';return{tickLines,tickC}')(v=>String(v),(s,k)=>s+' '+k.pc+'%');
 const L=F.tickLines([['A',{pc:.3,fl:0,bad:false}],['B',{pc:3,fl:0,bad:true}],['C',{pc:.2,fl:0,bad:false}]],{A:.3,B:3},0.1),sai=[];
 if(L.length!==3||!/^Chi phí mỗi lệnh đã cộng bước giá .*: A 0.1% \+ 0.3% · B 0.1% \+ 3%\.$/.test(L[0]))sai.push('dòng chi phí: '+L[0]);
 if(!/^Bước giá lớn so với giá .*: C 0.2%\.$/.test(L[1]||''))sai.push('dòng nhắc (chỉ C): '+L[1]);if(!/^Giá nhảy từng nấc lớn.*: B 3%\.$/.test(L[2]||''))sai.push('dòng không đáng tin (B): '+L[2]);
 if(F.tickC({pc:0.474})!==0.47||F.tickC(null)!==0)sai.push('tickC làm tròn sai');
 ok('Lời báo bước giá khi đã cộng vào chi phí: mã đã cộng chỉ ở dòng chi phí, mã chưa cộng vẫn được nhắc, mã không đáng tin vẫn bị báo; phần cộng làm tròn 0,01%',!sai.length,sai.join(' | '))}
/* Độ tin cậy của Tối ưu (hàm rel nguyên văn): kết quả dựng sẵn đủ 4 chấm; bước giá lớn “không đáng tin” ở cách Riêng → tối đa 1 chấm,
   bước giá chỉ nhắc hoặc cách Chung → không đổi */
{const rel=new Function(ham(MOC_T,'rel')+';return rel')(),G=k=>({kind:k,cells:[1],nI:[100],rO:[0.2],raw:[0.3],sm:[0.3]}),c=(R,tk)=>rel({...R,tk},0,[]).s;
 const v=[c(G('one')),c(G('one'),[['X',{pc:3,fl:0,bad:true}]]),c(G('one'),[['X',{pc:.3,fl:0,bad:false}]]),c(G('all'),[['X',{pc:3,fl:0,bad:true}]]),c({...G('all'),rO:[-0.12]}),c({...G('all'),rO:[0]}),c({...G('all'),rO:[-0.12],bI:[1],bO:[0]})];
 ok('Độ tin cậy Tối ưu: đủ điều kiện 4 chấm; Riêng + giá nhảy từng nấc lớn tối đa 1 chấm; bước giá chỉ nhắc hoặc cách Chung không đổi; lỗ (hoặc 0) ở phần kiểm tra tối đa 2 chấm dù không thua bộ so sánh; lỗ + cháy 1 chấm',v.join()=='4,1,4,4,2,2,1',v.join()+' (đúng 4,1,4,4,2,2,1)')}

/* ===== Phần 2: chạy trong app với nến Binance giả lập ===== */
(async()=>{const {chromium}=require('playwright');const br=await chromium.launch();
 const now=Date.now(),H1=36e5,N1=Math.floor(2.6*YR/H1),t1=Math.floor((now-2.6*YR)/H4)*H4;
 /* Nến H1 giả lập cho từng mã, gộp lên H4, D1 như Binance (nến đang chạy bị bỏ vì chưa đóng) */
 const H={},gop=(A,ms)=>{const R=[];for(const b of A){const t=Math.floor(b.t/ms)*ms,z=R[R.length-1];if(z&&z.t==t){z.h=Math.max(z.h,b.h);z.l=Math.min(z.l,b.l);z.c=b.c}else R.push({...b,t})}return R};
 /* OLDUSDT: mã đã ngừng giao dịch, nến cuối cách đây 400 ngày (Binance vẫn trả nến cũ) */
 /* STEPUSDT: bước giá khoảng 3% giá cuối (như BTTC); giá giả lập trôi xa nên bước giá đặt theo giá cuối của chuỗi */
 const TKS={};
 [['BTCUSDT',7,30000],['ETHUSDT',19,2000],['SOLUSDT',31,40],['OLDUSDT',43,5,400*DAY],['STEPUSDT',59,3e-4,0,.03]].forEach(([s,sd,p,lui=0,rt=0])=>{const A0=nen(sd,N1,p,t1-lui,H1),tk=rt?TKS[s]=+(A0[A0.length-1].c*rt).toPrecision(1):0,q=v=>tk?+(Math.max(1,Math.round(v/tk))*tk).toPrecision(8):v;
  const A=A0.map(b=>{const o=q(b.o),c=q(b.c);return{...b,o,c,h:Math.max(q(b.h),o,c),l:Math.min(q(b.l),o,c)}});H[s]={'1h':A,'4h':gop(A,H4),'1d':gop(A,DAY),'15m':[]}});
 /* Giờ app tải nến lần cuối theo mã · khung: app bỏ nến chưa đóng theo giờ lúc tải, nên bài so với nến đã đóng lúc đó.
   Lấy giờ lúc so sánh thì chạy qua ranh giới nến (ví dụ 08:00 UTC với H4) sẽ có thêm một nến app không có → lệch giả. */
 const SV={};
 const route=async r=>{const u=new URL(r.request().url()),q=u.searchParams;if(u.protocol==='file:')return r.continue();
  if(!u.host.includes('binance')||u.pathname!=='/api/v3/klines'||!H[q.get('symbol')])return r.abort();
  SV[q.get('symbol')+'|'+q.get('interval')]=Date.now();
  const A=H[q.get('symbol')][q.get('interval')]||[],ms={'15m':9e5,'1h':H1,'4h':H4,'1d':DAY}[q.get('interval')],st=+q.get('startTime')||0,n=Math.min(+q.get('limit')||500,1000);
  const R=A.filter(b=>b.t>=st).slice(0,n).map(b=>[b.t,String(b.o),String(b.h),String(b.l),String(b.c),'1',b.t+ms-1]);
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(R)})};
 const mo=async()=>{const pg=await br.newPage({viewport:{width:390,height:800}});const E=[];pg.on('pageerror',e=>E.push(e.message));await pg.route('**/*',route);
  await pg.goto('file://'+HTML);await pg.waitForTimeout(400);return[pg,E]};
 const so=s=>{const v=String(s).replace(/[−–]/g,'-').replace(/\./g,'').replace(',','.').replace(/[^\d.+-]/g,'');return parseFloat(v)/100};
 /* Nến app nhận được (đã đóng, giá dương) */
 const nhan=(s,tf)=>H[s][tf].filter(b=>b.t+({'1h':H1,'4h':H4,'1d':DAY}[tf])-1<(SV[s+'|'+tf]||Date.now()));

 /* Spot: lệnh vào rồi ra trong cùng một điểm giá, trên nến thật NEARUSDT H4 (06/05/2026): giá giảm một mạch 1,482 → 1,431,
   lệnh cũ chốt lời ở 1,482, PP6 vào lại ngay ở đỉnh kênh 1,482 rồi cắt lỗ trong cùng đoạn giá. Tính tay: tài sản E sau nến trước (lệnh cũ đóng đúng giá đóng nến trước
   nên E không đổi, tiền mặt = E), khối lượng Spot = min(E × rủi ro ÷ khoảng cắt lỗ, E ÷ giá vào, tiền mặt ÷ (giá vào × (1 + phí))), lãi/lỗ = khối lượng × (giá ra − giá vào − giá vào × phí) */
{const NB=JSON.parse('[[1777204800000,1.404,1.404,1.385,1.39],[1777219200000,1.39,1.398,1.384,1.391],[1777233600000,1.392,1.399,1.379,1.394],[1777248000000,1.395,1.413,1.392,1.405],[1777262400000,1.404,1.405,1.367,1.37],[1777276800000,1.37,1.381,1.367,1.378],[1777291200000,1.379,1.38,1.346,1.348],[1777305600000,1.347,1.358,1.34,1.346],[1777320000000,1.346,1.366,1.346,1.364],[1777334400000,1.364,1.364,1.352,1.36],[1777348800000,1.36,1.367,1.346,1.352],[1777363200000,1.352,1.355,1.342,1.347],[1777377600000,1.347,1.361,1.33,1.334],[1777392000000,1.333,1.354,1.331,1.35],[1777406400000,1.351,1.354,1.344,1.347],[1777420800000,1.347,1.366,1.344,1.365],[1777435200000,1.365,1.374,1.361,1.362],[1777449600000,1.362,1.373,1.355,1.356],[1777464000000,1.357,1.357,1.317,1.32],[1777478400000,1.32,1.329,1.293,1.312],[1777492800000,1.313,1.329,1.312,1.328],[1777507200000,1.328,1.343,1.322,1.33],[1777521600000,1.329,1.33,1.315,1.328],[1777536000000,1.329,1.332,1.318,1.324],[1777550400000,1.325,1.329,1.306,1.312],[1777564800000,1.312,1.313,1.301,1.304],[1777579200000,1.303,1.305,1.291,1.297],[1777593600000,1.298,1.32,1.293,1.309],[1777608000000,1.31,1.314,1.295,1.298],[1777622400000,1.298,1.302,1.294,1.299],[1777636800000,1.298,1.313,1.287,1.295],[1777651200000,1.295,1.298,1.286,1.294],[1777665600000,1.294,1.294,1.279,1.288],[1777680000000,1.289,1.3,1.286,1.297],[1777694400000,1.298,1.299,1.285,1.289],[1777708800000,1.29,1.296,1.278,1.281],[1777723200000,1.282,1.289,1.278,1.288],[1777737600000,1.288,1.301,1.287,1.292],[1777752000000,1.293,1.305,1.29,1.3],[1777766400000,1.301,1.304,1.277,1.283],[1777780800000,1.282,1.287,1.275,1.28],[1777795200000,1.279,1.284,1.268,1.277],[1777809600000,1.277,1.283,1.268,1.273],[1777824000000,1.274,1.279,1.269,1.278],[1777838400000,1.278,1.286,1.269,1.275],[1777852800000,1.276,1.301,1.262,1.297],[1777867200000,1.298,1.312,1.281,1.284],[1777881600000,1.284,1.285,1.245,1.253],[1777896000000,1.253,1.283,1.247,1.268],[1777910400000,1.269,1.283,1.261,1.276],[1777924800000,1.276,1.288,1.256,1.262],[1777939200000,1.262,1.276,1.258,1.27],[1777953600000,1.27,1.281,1.269,1.273],[1777968000000,1.273,1.281,1.269,1.28],[1777982400000,1.28,1.295,1.273,1.273],[1777996800000,1.274,1.291,1.265,1.291],[1778011200000,1.29,1.317,1.288,1.296],[1778025600000,1.296,1.322,1.288,1.317],[1778040000000,1.318,1.359,1.308,1.359],[1778054400000,1.359,1.482,1.358,1.482],[1778068800000,1.482,1.517,1.431,1.51],[1778083200000,1.51,1.528,1.493,1.504],[1778097600000,1.505,1.547,1.476,1.487],[1778112000000,1.488,1.502,1.464,1.488],[1778126400000,1.487,1.529,1.481,1.504],[1778140800000,1.503,1.504,1.465,1.474]]').map(([t,o,h,l,c])=>({t,o,h,l,c})),T=NB.map(b=>b.t),p={n:10,x:5,atr:1.5,rr:2},cf=0.001;
 const q=thuong('donch');Object.assign(q,{side:'buy',ent:'stop',hold:0,capital:1,cost:0.1},p,{risk:1.5});const m=M.donch.make(q,NB[0].o);m.B=NB;m.trace=[];let ev=null;
 NB.forEach((b,i)=>{m.cb=i+1;for(const v of [b.o,...(b.c>=b.o?[b.l,b.h]:[b.h,b.l]),b.c])if(Math.abs(v-m.x)>1e-12){const n0=m.trace.length;m.feed(v);const Tr=m.trace.slice(n0),e=Tr.find(z=>z.k=='in'&&!m.open.has(z.id));if(e&&!ev)ev={i,e,z:Tr.find(z=>z.k=='out'&&z.id===e.id),old:Tr.filter(z=>z.k=='out'&&z.id!==e.id),n:m.open.size}}});
 const sai=[];if(!ev||ev.old.length!==1||ev.n||ev.old[0].y!==NB[ev.i-1].c)sai.push('bài thử: không còn đúng tình huống (lệnh cũ đóng ở giá đóng nến trước, sau đó không còn lệnh mở)');
 else for(const rk of [1.5,60]){const Z=DM.pp6Cash(['NEARUSDT'],{NEARUSDT:NB},T,p,rk,()=>[0,0],0,{}),P=Z.P.NEARUSDT,a=P.get(T[ev.i-1]),b=P.get(T[ev.i]),E=1+a[0],e=ev.e.e,r=e-ev.e.sl;
  const q1=Math.min(E*rk/100/r,E/e,E/(e*(1+cf))),mong=E+q1*(ev.z.y-e-e*cf);if(b[1]!==0)sai.push('rủi ro '+rk+'%: còn lệnh mở sau nến');
  if(!gan(1+b[0],mong,1e-12))sai.push(`rủi ro ${rk}%: tài sản sau nến ${(1+b[0]).toFixed(6)} ≠ tính tay ${mong.toFixed(6)} (khối lượng ${q1.toFixed(4)}${q1===E/(e*(1+cf))?', theo tiền mặt':''})`)}
 ok('Spot, lệnh vào rồi ra trong cùng một điểm giá (nến thật NEARUSDT: chốt lời xong vào lại ngay rồi cắt lỗ): khối lượng và lãi/lỗ theo Spot khớp tính tay (rủi ro 1,5%; rủi ro 60% giới hạn theo tiền mặt vừa được lệnh cũ trả về)',!sai.length,sai.join(' | '))}

console.log('— Danh mục chạy trong app (nến Binance giả lập)');
 {const [pg,E]=await mo();await pg.click('#tbLoc');await pg.click('#f_seg [data-m=dm]');
  const S={d:'BTCUSDT, ETHUSDT',g:'SOLUSDT',gm:'buyrb',gw:30,gst:4,gmx:40,gstop:25,risk:1.5,ddT:20};
  await pg.evaluate(S=>{for(const [k,v] of Object.entries(S)){const e=document.getElementById('m_'+k);e.value=v;e.dispatchEvent(new Event('change'))}},S);
  const set=await pg.$eval('#m_set',e=>e.value);
  await pg.click('#m_run');await pg.waitForFunction(()=>!document.getElementById('m_res').hidden||document.getElementById('m_err').textContent,null,{timeout:120000});
  const err=await pg.$eval('#m_err',e=>e.textContent);
  const man=await pg.$$eval('#m_res table tr',R=>R.map(r=>[...r.children].map(c=>c.textContent.trim())));
  /* Tính lại độc lập: PP6 từng sản phẩm (Lab), lưới (Lab), gộp một tài khoản, Spot, dò rủi ro */
  const p=set=='ref'?M.donch.opt.ref:null,Ds=['BTCUSDT','ETHUSDT'],B={BTCUSDT:nhan('BTCUSDT','4h'),ETHUSDT:nhan('ETHUSDT','4h'),SOLUSDT:nhan('SOLUSDT','4h')};
  const T=[...new Set(Object.values(B).flatMap(A=>A.map(b=>b.t)))].sort((a,b)=>a-b);
  const lab=Object.fromEntries(Ds.map(s=>{const q=thuong('donch');Object.assign(q,{side:'buy',ent:'stop',hold:0,capital:1,cost:0.1},p,{risk:S.risk});const m=M.donch.make(q,B[s][0].o);m.B=B[s];
   const P=new Map();feedBars(m,B[s],(m,i)=>P.set(B[s][i].t,m.real+m.fl));return[s,P]}));
  const lg=luoiDM('buyrb',S.gst,S.gmx,S.gstop/100,B.SOLUSDT),gP=new Map(B.SOLUSDT.map((b,i)=>[b.t,lg.P[i]])),wg=S.gw/100;
  const gAt=()=>{let z=null;return t=>{z=gP.get(t)||z;return z?[wg*z[0],wg*z[1]]:[0,0]}};
  const duong=(F)=>{const ga=gAt(),la={};return T.map(t=>{let v=1+ga(t)[0];for(const s of Ds){const u=F[s].get(t);if(u!=null)la[s]=u;v+=la[s]??0}return v})};
  const I=T.map((_,i)=>i).filter(i=>i%6==0||i==T.length-1),Ts=I.map(i=>T[i]),pk=A=>I.map(i=>A[i]);
  const Ep=duong(lab),Ed=(()=>{const la={};return T.map(t=>{let v=1;for(const s of Ds){const u=lab[s].get(t);if(u!=null)la[s]=u;v+=la[s]??0}return v})})(),Eg=(()=>{const ga=gAt();return T.map(t=>1+ga(t)[0])})();
  const spot=r=>{const A=DM.pp6Cash(Ds,B,T,p,r,gAt(),wg);return chiSo(Ts,pk(duong(Object.fromEntries(Ds.map(s=>[s,new Map([...A.P[s]].map(([t,v])=>[t,v[0]]))])))))};
  const X={p:chiSo(Ts,pk(Ep)),sp:spot(S.risk),d:chiSo(Ts,pk(Ed)),g:chiSo(Ts,pk(Eg))};
  const dong2=n=>man.find(r=>r[0]==n),sai=[];
  for(const [n,k] of [['Danh mục','p'],['Spot','sp'],['Chỉ PP6','d'],['Chỉ lưới','g']]){const r=dong2(n);if(!r){sai.push('thiếu dòng '+n);continue}
   const [c,dd,w]=r.slice(1).map(so);if(Math.abs(c-X[k].c)>0.006||Math.abs(-dd-X[k].dd)>0.006||Math.abs(w-X[k].worst)>0.006)sai.push(`${n}: app ${r.slice(1).join(' ')} · tính lại ${(X[k].c*100).toFixed(1)}% ${(-X[k].dd*100).toFixed(1)}% ${(X[k].worst*100).toFixed(1)}%`)}
  ok(`Bảng Danh mục (Danh mục, Spot, Chỉ PP6, Chỉ lưới: lãi/năm, sụt giảm, năm tệ) khớp phép tính lại${set=='ref'?'':' (bộ '+set+')'}`,!err&&!sai.length&&p,err||sai.join(' | ')||'bộ PP6 không phải Đề xuất chung');
  /* Dò rủi ro cho Robot: mức đã chọn đạt ngưỡng, mức kế tiếp vượt ngưỡng (hoặc đã thử tới 5%) */
  const rd=await pg.$eval('#m_res',e=>{const b=e.querySelector('#m_rdB');return b?+b.dataset.r:null}),RK=[0.1,0.15,0.2,0.25,0.3,0.35,0.4,0.5,0.6,0.75,1,1.25,1.5,2,2.5,3,4,5];
  let mong=null;for(const r of RK){if(spot(r).dd<=S.ddT/100)mong=r;else break}
  ok(`Dò rủi ro để Spot sụt giảm ≤ ${S.ddT}%: app chọn ${rd}%, tính lại ${mong}%`,rd===mong,`${rd} ≠ ${mong}`);
  ok('Danh mục không lỗi JS',!E.length,E.join(' | '));await pg.close()}

 console.log('— Tối ưu Riêng PP6 chạy trong app và “Áp vào Lab”');
 {const [pg,E]=await mo();await pg.click('#tbLoc');await pg.click('#f_seg [data-m=opt]');
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'));e.dispatchEvent(new Event('input'))};
   S('o_m','donch');const k=document.querySelector('#o_kind [data-k=one],[data-kind=one]');if(k)k.click();S('o_sym','ETHUSDT');S('o_tf','4h')});
  const kind=await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_optui')||'{}').kind);
  await pg.click('#o_run');await pg.waitForFunction(()=>/Xong|Độ nhạy|độ nhạy/.test(document.getElementById('o_stat').textContent)&&!document.getElementById('o_run').disabled||document.getElementById('o_err').textContent,null,{timeout:180000});
  const err=await pg.$eval('#o_err',e=>e.textContent);
  const R=await pg.evaluate(()=>{const v=JSON.parse(localStorage.getItem('tl_opt')||'{}'),u=JSON.parse(localStorage.getItem('tl_optui')||'{}');return v[u.cur]});
  let sai=[];if(!R)sai.push('không có kết quả lưu ở tl_opt');
  else{const B=nhan('ETHUSDT','4h'),tS=R.tS;
   /* Mỗi bộ thông số: số lưu (dùng để xếp hạng và hiện) = Lab chạy lại */
   for(const i of [R.best,0,Math.floor(R.P.length/2),R.P.length-1]){const p=R.P[i],q=thuong('donch');Object.assign(q,M.donch.opt.fix,p);const{E:Eq,N}=labTK('donch',q,B),X=chiSoTK(B,Eq,N,q.capital,tS);
    for(const k of ['cI','dI','rO','dO'])if(!gan(R[k][i],Math.round(X[k]*1000)/1000,1e-9))sai.push(`bộ ${JSON.stringify(p)} ${k}: lưu ${R[k][i]} ≠ Lab ${X[k].toFixed(3)}`)}
   /* Số hiện trên thẻ kết quả của bộ đề xuất */
   const txt=await pg.$eval('#o_resC',e=>e.innerText),pc=v=>{const r=Math.round(v*100);return(r>0?'+':'')+(r+'').replace('-','−')+'%'};
   for(const k of ['cI','rO'])if(!txt.replace(/-/g,'−').includes(pc(R[k][R.best]).replace(/-/g,'−')))sai.push(`thẻ kết quả không có ${k} = ${pc(R[k][R.best])}`);
   if(/Bước giá|nấc lớn/.test(txt))sai.push('ETH bị báo bước giá lớn')}
  ok(`Tối ưu Riêng ETHUSDT H4: lãi/năm, sụt giảm (trong mẫu, 12 tháng cuối) đã lưu và hiện khớp Lab chạy lại${kind=='one'?'':' (chưa chọn được cách Riêng: '+kind+')'}`,!err&&!sai.length&&kind=='one',err||sai.slice(0,4).join(' | '));
  if(R){await pg.click('#o_lab');await pg.waitForTimeout(400);
   const v=await pg.evaluate(()=>{const o={m:document.getElementById('method').value};document.querySelectorAll('[id^=p_]').forEach(e=>o[e.id.slice(2)]=e.value);o.sym=(document.getElementById('b_sym')||{}).value;o.tf=(document.getElementById('b_tf')||{}).value;return o});
   const p=R.P[R.sel??R.best],f={...M.donch.opt.fix};delete f.capital;const can={...f,...p},sai2=Object.entries(can).filter(([k,x])=>String(v[k])!==String(x)).map(([k,x])=>`${k}: Lab ${v[k]} ≠ ${x}`);
   if(v.m!=='donch')sai2.push('phương pháp '+v.m);if(v.sym!=='ETHUSDT'||v.tf!=='4h')sai2.push('dữ liệu '+v.sym+' '+v.tf);
   ok('“Áp vào Lab” điền đúng bộ thông số, giả định khi tối ưu (chỉ mua, lệnh chờ, rủi ro, chi phí) và sản phẩm · khung',!sai2.length,sai2.join(' | '))}
  ok('Tối ưu không lỗi JS',!E.length,E.join(' | '));await pg.close()}

 console.log('— Tối ưu Riêng PP4 (lưới spot): thẻ kết quả ghi “thiếu tiền mặt”');
 {const [pg,E]=await mo();await pg.click('#tbLoc');await pg.click('#f_seg [data-m=opt]');
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'));e.dispatchEvent(new Event('input'))};
   S('o_m','buyrb');const k=document.querySelector('#o_kind [data-k=one]');if(k)k.click();S('o_sym','ETHUSDT');S('o_tf','4h')});
  await pg.click('#o_run');await pg.waitForFunction(()=>/Xong|Độ nhạy|độ nhạy/.test(document.getElementById('o_stat').textContent)&&!document.getElementById('o_run').disabled||document.getElementById('o_err').textContent,null,{timeout:180000});
  const err=await pg.$eval('#o_err',e=>e.textContent),sai=[];
  const R=await pg.evaluate(()=>{const v=JSON.parse(localStorage.getItem('tl_opt')||'{}'),u=JSON.parse(localStorage.getItem('tl_optui')||'{}');return v[u.cur]});
  /* Khóa bộ có nhiều chu kỳ bỏ lệnh mua nhất: dòng nhỏ dưới “Chu kỳ cháy tài khoản” phải ghi “thiếu tiền mặt N”, không ghi “hết vốn” */
  let v=0;if(!R||R.k!=='buyrb')sai.push('không có kết quả PP4');
  /* PP4 chỉ thử lưới từ 2% (lưới hẹp quá lạc quan); bộ so sánh là bộ cơ sở lưới 2% */
  if(R&&R.P.some(p=>p.step<2))sai.push('còn thử lưới dưới 2%: '+[...new Set(R.P.map(p=>p.step))].join(', '));
  else{const i=R.P.map((_,j)=>j).reduce((b,j)=>R.vI[j]+R.vO[j]>R.vI[b]+R.vO[b]?j:b,0);v=R.vI[i]+R.vO[i];
   for(const q of R.ks)await pg.evaluate(([q,x])=>{const e=document.querySelector(`#o_resC select[data-q="${q}"]`);e.value=String(x);e.dispatchEvent(new Event('change',{bubbles:true}))},[q,R.P[i][q]]);
   const t=await pg.$eval('#o_resC',e=>e.innerText);
   if(!v)sai.push('bài thử: không bộ nào thiếu tiền mặt');else if(!t.includes('thiếu tiền mặt '+v))sai.push('thẻ thiếu “thiếu tiền mặt '+v+'”');
   if(/hết vốn/.test(t))sai.push('thẻ còn ghi “hết vốn”');if(!M.buyrb.warn||!t.includes('⚠ '+M.buyrb.warn))sai.push('thẻ thiếu cảnh báo “lưới hẹp lạc quan” của PP4');if(!/cơ sở [+−-]?\d/.test(t))sai.push('thẻ thiếu “cơ sở …” (kiểm tra 12 tháng của bộ cơ sở lưới 2%)');
   /* Các cảnh báo liền nhau gộp thành một khung (mỗi ý một dòng), không xếp chồng nhiều khung vàng */
   if(await pg.$('#o_resC .verd.wn + .verd.wn'))sai.push('hai khung cảnh báo liền nhau')}
  ok(`Tối ưu PP4: thẻ kết quả ghi “thiếu tiền mặt ${v}” (chu kỳ có lệnh mua bị bỏ), không ghi “hết vốn”; có cảnh báo lưới hẹp lạc quan (METHODS.buyrb.warn); chỉ thử lưới từ 2%, so với bộ cơ sở lưới 2%; cảnh báo gộp một khung`,!err&&!sai.length,err||sai.join(' | '));
  ok('Không lỗi JS',!E.length,E.join(' | '));await pg.close()}

 console.log('— Mã đã ngừng giao dịch ở Tối ưu và Danh mục');
 {const [pg,E]=await mo(),A=H.OLDUSDT['4h'],d=new Date(A[A.length-1].t),q=v=>String(v).padStart(2,'0'),ng=q(d.getDate())+'/'+q(d.getMonth()+1)+'/'+d.getFullYear();
  await pg.click('#tbLoc');await pg.click('#f_seg [data-m=opt]');
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'));e.dispatchEvent(new Event('input'))};
   S('o_m','donch');const k=document.querySelector('#o_kind [data-k=one],[data-kind=one]');if(k)k.click();S('o_sym','OLDUSDT');S('o_tf','4h')});
  await pg.click('#o_run');await pg.waitForFunction(()=>document.getElementById('o_err').textContent||/Xong/.test(document.getElementById('o_stat').textContent),null,{timeout:60000});
  const oe=await pg.$eval('#o_err',e=>e.textContent);
  ok('Tối ưu Riêng OLDUSDT H4: không tối ưu trên nến cũ, ghi “Bỏ qua: OLDUSDT H4 (ngừng giao dịch từ '+ng+')”',oe.includes(`Bỏ qua: OLDUSDT H4 (ngừng giao dịch từ ${ng})`),oe||'không báo lỗi');
  await pg.click('#f_seg [data-m=dm]');
  await pg.evaluate(S=>{for(const [k,v] of Object.entries(S)){const e=document.getElementById('m_'+k);e.value=v;e.dispatchEvent(new Event('change'))}},{d:'BTCUSDT, OLDUSDT',g:'SOLUSDT',gm:'buyrb'});
  await pg.click('#m_run');await pg.waitForFunction(()=>document.getElementById('m_err').textContent||!document.getElementById('m_res').hidden,null,{timeout:120000});
  const me=await pg.$eval('#m_err',e=>e.textContent);
  ok('Danh mục có OLDUSDT: dừng và nhắc bỏ mã đã ngừng giao dịch từ '+ng,me.includes(`OLDUSDT đã ngừng giao dịch từ ${ng}. Hãy bỏ khỏi danh sách.`),me||'không báo lỗi');
  ok('Không lỗi JS',!E.length,E.join(' | '));await pg.close()}

 console.log('— Mã bước giá lớn ở Tối ưu và Danh mục');
 {const [pg,E]=await mo(),A=nhan('STEPUSDT','4h'),L=A.slice(-300),pc=TKS.STEPUSDT/L[L.length-1].c*100,fl=L.filter(b=>b.h<=b.l).length/L.length,f2=v=>String(+v.toFixed(2)).replace('.',',');
  /* Tối ưu dùng bước giá lớn nhất trong các lần tải (Riêng: một mã, một khung) — ở đây chỉ một khung nên đúng bằng 300 nến H4 cuối */
  const dung='Giá nhảy từng nấc lớn, kết quả chạy thử không đáng tin: STEPUSDT '+f2(pc)+'%'+(fl>=.2?` (${Math.round(fl*100)}% số nến không đổi giá)`:'')+'.';
  await pg.click('#tbLoc');await pg.click('#f_seg [data-m=opt]');
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'));e.dispatchEvent(new Event('input'))};
   S('o_m','donch');const k=document.querySelector('#o_kind [data-k=one],[data-kind=one]');if(k)k.click();S('o_sym','STEPUSDT');S('o_tf','4h')});
  await pg.click('#o_run');await pg.waitForFunction(()=>/Xong|Độ nhạy|độ nhạy/.test(document.getElementById('o_stat').textContent)&&!document.getElementById('o_run').disabled||document.getElementById('o_err').textContent,null,{timeout:180000});
  const oe=await pg.$eval('#o_err',e=>e.textContent),C=await pg.$eval('#o_resC',e=>({t:e.innerText,d:(e.querySelector('.rel i')||{}).textContent||''})),sai=[];
  if(!(pc>=1||fl>=.2))sai.push(`bài thử: bước giá ${f2(pc)}%, ${Math.round(fl*100)}% nến phẳng — chưa tới mức không đáng tin`);if(oe)sai.push(oe);
  if(!C.t.includes(dung))sai.push('thẻ kết quả thiếu: '+dung);const nd=(C.d.match(/●/g)||[]).length;if(nd>1||C.d.length!=4)sai.push('độ tin cậy '+C.d);
  /* Chi phí mỗi lệnh = 0,1% + bước giá (làm tròn 0,01%): số lưu của mọi bộ đã thử = Lab chạy lại với chi phí đó */
  const ad=Math.round(pc*100)/100,cst=+(M.donch.opt.fix.cost+ad).toFixed(2),dcx=`Chi phí mỗi lệnh đã cộng bước giá (vào lệnh theo giá thị trường mất thêm ít nhất một bước giá): STEPUSDT 0,1% + ${f2(ad)}%.`;
  if(!C.t.includes(dcx))sai.push('thẻ kết quả thiếu: '+dcx);if(/kém hơn chạy thử/.test(C.t))sai.push('vẫn ghi “kém hơn chạy thử” dù đã cộng vào chi phí');
  const R=await pg.evaluate(()=>{const v=JSON.parse(localStorage.getItem('tl_opt')||'{}'),u=JSON.parse(localStorage.getItem('tl_optui')||'{}');return v[u.cur]});
  /* Chi phí lớn so với khoảng cắt lỗ làm tài khoản cháy: số không được dưới −100%, thẻ kết quả báo cháy */
  if(R){const lo=['cI','rO'].flatMap(k=>R[k].filter(v=>v<-1)),bn=R.bI[R.best]+R.bO[R.best];if(lo.length)sai.push('lãi/lỗ dưới −100%: '+lo.slice(0,3).join(' '));
   if(Math.max(...R.dI,...R.dO)>1)sai.push('sụt giảm quá 100%');if(!bn)sai.push('bài thử: bộ đề xuất không cháy');else if(!C.t.includes(`Tài khoản cháy (về 0) ở ${bn}/1 ô với bộ này.`))sai.push('thẻ kết quả không báo cháy')}
  if(!R||!R.cx||R.cx.STEPUSDT!==ad)sai.push('chi phí cộng thêm lưu: '+JSON.stringify(R&&R.cx)+' · đúng '+ad);
  else for(const i of [R.best,0,R.P.length-1]){const q=thuong('donch');Object.assign(q,M.donch.opt.fix,R.P[i],{cost:cst});const{E:Eq,N}=labTK('donch',q,A),X=chiSoTK(A,Eq,N,q.capital,R.tS);
   for(const k of ['cI','dI','rO','dO'])if(!gan(R[k][i],Math.round(X[k]*1000)/1000,1e-9))sai.push(`bộ ${JSON.stringify(R.P[i])} ${k}: lưu ${R[k][i]} ≠ Lab (chi phí ${cst}%) ${X[k].toFixed(3)}`)}
  ok('Tối ưu Riêng STEPUSDT H4 (bước giá khoảng 3%): báo “không đáng tin”, độ tin cậy tối đa 1 chấm; chi phí mỗi lệnh = 0,1% + bước giá, số lưu khớp Lab chạy lại với chi phí đó; tài khoản cháy thì dừng ở −100% và thẻ báo cháy',!sai.length,sai.slice(0,4).join(' | '));
  /* Kiểm tra độ nhạy (tự chạy sau Tối ưu) cũng phải cộng bước giá: số “thô” = Lab chạy lại trên đúng nến H4 nó dùng với chi phí 0,1% + bước giá;
     số “chi tiết” (đường đi trong nến lấy từ H1) = sim của app với đúng phần cộng thêm */
  {const z=R&&R.sens,PT=b=>b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c];
   const s3=[];if(!z)s3.push('không có kết quả kiểm tra độ nhạy');
   else{const c=z.cells[0],p=R.P[z.i],q=thuong('donch');Object.assign(q,M.donch.opt.fix,p,{cost:cst});
    /* Nến H4: bộ tối ưu đã tải đủ nên kiểm tra độ nhạy dùng lại (= A); nến H1: tải từ 6 tháng trước, đường đi trong nến = các điểm giá của nến H1 nằm trong nến H4 */
    const{E:Eq,N}=labTK('donch',q,A),rc=Math.round(chiSoTK(A,Eq,N,q.capital,z.t0).rO*1000)/1000,F=nhan('STEPUSDT','1h').filter(b=>b.t>=z.at-182*DAY&&b.t>=z.t0),Mp=new Map();
    for(const f of F){const t=Math.floor(f.t/H4)*H4;Mp.has(t)||Mp.set(t,[]);Mp.get(t).push(...PT(f))}
    const r3=v=>Math.round(v*1000)/1000,rf=r3(OPT.sim('donch',p,A,z.t0,b=>Mp.get(b.t),ad).rO),rf0=r3(OPT.sim('donch',p,A,z.t0,b=>Mp.get(b.t)).rO);
    if(c.c!=='STEPUSDT H4'||c.f!=='H1')s3.push('ô kiểm tra '+c.c+' ↔ '+c.f);
    if(!gan(c.rc,rc,1e-9))s3.push(`số thô ${c.rc} ≠ Lab (chi phí ${cst}%) ${rc}`);
    if(!gan(c.rf,rf,1e-9))s3.push(`số chi tiết ${c.rf} ≠ cùng chi phí ${rf}${gan(c.rf,rf0,1e-9)?' (= không cộng bước giá)':''}`)}
   ok('Kiểm tra độ nhạy STEPUSDT H4 ↔ H1: dùng chi phí 0,1% + bước giá như kết quả tối ưu (số thô khớp Lab chạy lại, số chi tiết khớp cùng chi phí)',!s3.length,s3.join(' | '))}
  await pg.click('#o_lab');await pg.waitForTimeout(400);
  {const v=await pg.evaluate(()=>[document.getElementById('p_cost').value,document.getElementById('stat').textContent]);
   ok(`“Áp vào Lab” STEPUSDT: ô Chi phí = ${f2(cst)}% (0,1% + bước giá), lời báo ghi “gồm bước giá”`,+v[0]===cst&&v[1].includes('gồm bước giá '+f2(ad)+'%'),v.join(' · '))}
  await pg.click('#tbLoc');
  await pg.click('#f_seg [data-m=dm]');
  /* Bộ Mặc định: với bộ “Đề xuất chung H4” (12/2026: 30/10/3 ATR/1:5) STEPUSDT giả lập (bước giá 3%) làm tài khoản gộp cháy ở mọi mức rủi ro thử,
     nên “Chỉ PP6 khớp Lab” chỉ còn so −100% với −100%; trường hợp cháy thử riêng ở bài sau */
  const S2={set:'def',d:'BTCUSDT, STEPUSDT',g:'SOLUSDT',gm:'buyrb',gw:30,gst:4,gmx:40,gstop:25,risk:1.5,ddT:20};
  await pg.evaluate(S=>{for(const [k,v] of Object.entries(S)){const e=document.getElementById('m_'+k);e.value=v;e.dispatchEvent(new Event('change'))}},S2);
  const set2=await pg.$eval('#m_set',e=>e.value);
  await pg.click('#m_run');await pg.waitForFunction(()=>document.getElementById('m_err').textContent||!document.getElementById('m_res').hidden,null,{timeout:120000});
  const me=await pg.$eval('#m_err',e=>e.textContent),V=await pg.$$eval('#m_res .verd',P=>P.flatMap(p=>p.tagName=='UL'?[...p.children].map(l=>l.textContent):[p.textContent])),s2=[];if(me)s2.push(me);
  const v=V.filter(t=>/Bước giá|nấc lớn/.test(t));if(v.length!==1||v[0]!==dung)s2.push('lời báo: '+(v.join(' / ')||'không có')+' · đúng '+dung);
  if(!V.includes(dcx))s2.push('thiếu dòng chi phí: '+dcx);
  /* “Chỉ PP6” = PP6 từng sản phẩm như Lab, chi phí BTC 0,1%, STEP 0,1% + bước giá; Spot tính lại bằng pp6Cash của app với cùng chi phí */
  const p2=set2=='ref'?M.donch.opt.ref:null,Ds=['BTCUSDT','STEPUSDT'],B2={BTCUSDT:nhan('BTCUSDT','4h'),STEPUSDT:A},T2=[...new Set(Object.values(B2).flatMap(A=>A.map(b=>b.t)))].sort((a,b)=>a-b);
  const lab2=Object.fromEntries(Ds.map(s=>{const q=thuong('donch');Object.assign(q,{side:'buy',ent:'stop',hold:0,capital:1,cost:s=='STEPUSDT'?cst:0.1},p2,{risk:S2.risk});const m=M.donch.make(q,B2[s][0].o);m.B=B2[s];
   const P=new Map();feedBars(m,B2[s],(m,i)=>P.set(B2[s][i].t,m.real+m.fl));return[s,P]}));
  const I2=T2.map((_,i)=>i).filter(i=>i%6==0||i==T2.length-1),Ed2=(()=>{const la={};return T2.map(t=>{let v=1;for(const s of Ds){const u=lab2[s].get(t);if(u!=null)la[s]=u;v+=la[s]??0}return v})})(),X2=chiSo(I2.map(i=>T2[i]),I2.map(i=>Ed2[i]));
  const man2=await pg.$$eval('#m_res table tr',R=>R.map(r=>[...r.children].map(c=>c.textContent.trim()))),r2=man2.find(r=>r[0]=='Chỉ PP6');
  if(!r2)s2.push('thiếu dòng Chỉ PP6');else{const [c,dd]=r2.slice(1).map(so);if(Math.abs(c-X2.c)>0.006||Math.abs(-dd-X2.dd)>0.006)s2.push(`Chỉ PP6: app ${r2.slice(1).join(' ')} · tính lại ${(X2.c*100).toFixed(1)}% ${(-X2.dd*100).toFixed(1)}%`)}
  ok('Danh mục BTCUSDT + STEPUSDT: một dòng “không đáng tin” cho STEPUSDT, dòng chi phí đã cộng bước giá; “Chỉ PP6” khớp Lab với chi phí STEP 0,1% + bước giá; BTC, SOL không bị báo',!s2.length,s2.join(' | '));
  /* Tài khoản gộp về 0 (STEP rủi ro 5%/lệnh, chi phí 0,1% + bước giá): từ mốc đó tính là 0 — ngày cháy theo Lab từng nến H4, lãi/năm −100%, sụt giảm 100% */
  {const S3={d:'STEPUSDT',g:'',risk:5};await pg.evaluate(S=>{for(const [k,v] of Object.entries(S)){const e=document.getElementById('m_'+k);e.value=v;e.dispatchEvent(new Event('change'))}},S3);
   await pg.click('#m_run');await pg.waitForFunction(()=>document.getElementById('m_err').textContent||!document.getElementById('m_res').hidden&&!document.getElementById('m_run').disabled,null,{timeout:120000});
   const q=thuong('donch');Object.assign(q,{side:'buy',ent:'stop',hold:0,capital:1,cost:cst},p2,{risk:S3.risk});const m=M.donch.make(q,A[0].o);m.B=A;let tc=null;
   feedBars(m,A,(m,i)=>{if(tc==null&&1+m.real+m.fl<=0)tc=A[i].t});
   /* Spot không đòn bẩy nên không về 0, kể cả lệnh vào rồi ra trong cùng một điểm giá (giá nhảy cả nấc lớn, khoảng cắt lỗ gần 0: PP6 thường cháy vì phí của lệnh rất to) */
   const Zs=DM.pp6Cash(['STEPUSDT'],{STEPUSDT:A},A.map(b=>b.t),p2,S3.risk,()=>[0,0],0,{STEPUSDT:ad});let mS=1;for(const b of A){const v=Zs.P.STEPUSDT.get(b.t);if(v)mS=Math.min(mS,1+v[0])}
   const V3=await pg.$$eval('#m_res .verd',P=>P.flatMap(p=>p.tagName=='UL'?[...p.children].map(l=>l.textContent):[p.textContent])),man3=await pg.$$eval('#m_res table tr',R=>R.map(r=>[...r.children].map(c=>c.textContent.trim()))),s3=[];
   if(tc==null)s3.push('bài thử: tài khoản không về 0');else{const q2=v=>String(v).padStart(2,'0'),nf=t=>{const d=new Date(t);return q2(d.getDate())+'/'+q2(d.getMonth()+1)+'/'+d.getFullYear()},ng=nf(tc),dg=`Tài khoản cháy (về 0), từ đó tính là 0: Danh mục ngày ${ng} · Chỉ PP6 ngày ${ng}.`;if(!(mS>0))s3.push('Spot về '+mS.toFixed(4));
    if(!V3.some(t=>t.startsWith(dg)))s3.push('lời báo: '+(V3.find(t=>/cháy/.test(t))||'không có')+' · đúng '+dg);
    for(const n of ['Danh mục','Chỉ PP6']){const r=man3.find(r=>r[0]==n);if(!r){s3.push('thiếu dòng '+n);continue}const [c,dd]=r.slice(1).map(so);if(Math.abs(c+1)>1e-6||Math.abs(dd+1)>1e-6)s3.push(n+': '+r.slice(1).join(' '))}
}
   ok('Danh mục STEPUSDT rủi ro 5%: tài khoản về 0 thì báo cháy đúng ngày (theo Lab từng nến H4), từ đó tính là 0: lãi/năm −100%, sụt giảm −100%; Spot không về 0 (lệnh vào rồi ra trong cùng một điểm giá cũng theo khối lượng Spot)',!s3.length,s3.join(' | '))}
  ok('Không lỗi JS',!E.length,E.join(' | '));await pg.close()}
 await br.close();
 console.log(`\n${nOk} đạt · ${nBad} sai`);process.exit(nBad?1:0)})().catch(e=>{console.log('✗ LỖI: '+e.stack);process.exit(1)});
