// Thử tab Lab qua giao diện, so số hiện trên màn hình với code phương pháp chạy độc lập trong Node (cùng nến, cùng thông số).
// Không cần mạng: dữ liệu Tự nhập (CSV giả lập) và nến Binance giả lập.
//   1. Cả 7 phương pháp chạy hết dữ liệu (tốc độ Tức thì): “Tất cả số liệu”, ô tổng, % vốn, dòng Giá · Tổng, số nến, nhật ký,
//      phí ước tính của lưới (0,05% mỗi lần khớp), số dư/lệnh đã đóng của PP6, PP7; nến app đọc từ CSV đúng như đã ghi.
//   2. Tài khoản cháy (lưới bán): dừng đúng điểm giá làm tài khoản về 0, báo đúng nến, số không chạy tiếp. Lưới mua spot (PP1, PP4) có vốn:
//      thiếu tiền mặt thì bỏ lệnh mua, chạy tiếp, tiền mặt không âm, dòng số liệu tiền mặt và số lệnh bỏ.
//   3. Chạy từng nến (⏭), hoàn tác, thanh điều khiển nổi gọi lại nút gốc và hiện cùng dòng số.
//   4. Bấm tay (▲ ▼, hoàn tác) với lưới.
//   5. Ô “Bộ thông số”: Đề xuất chung, “Đã sửa tay”, nút “↺ Về mặc định”; PP6 khóa Bấm tay.
//   6. “＋ Lưu để so sánh” (kèm dòng “Chỉ giữ sản phẩm”), xóa danh sách bấm hai lần.
//   7. Không có lệnh nào thì nêu lý do (PP7 lọc EMA200 vùng H4 thiếu nến).
//   8. Nguồn Nến Binance: tải đúng số nến (nhiều lần tải), chạy đúng nến đã tải; mã đã ngừng giao dịch (nến cũ) thì ghi ngày ngừng;
//      mã bước giá lớn so với giá (kiểu BTTC) thì báo bước giá (% giá), % nến không đổi giá, “không đáng tin”; mã thường không báo.
//   9. Giá rất nhỏ (khoảng 0,0000032): giá, thang giá đủ chữ số có nghĩa, không có “-0”.
//  10. Lưới: dòng “Mỗi lệnh ≈ … tiền mặt” dưới ô Số lượng = số lượng × giá khởi tạo (Tự nhập, Bấm tay) hay giá hiện tại (Binance chưa tải mã đó); PP5, PP6 không có;
//      “Chia đều vốn” điền số lượng = vốn ÷ (số lệnh khi đủ × giá), làm tròn xuống 4 chữ số có nghĩa (PP3 hai chiều: 2 × tối đa).
// Dùng: node thu_lab.js /đường/dẫn/index.html   → thoát mã 1 nếu có mục sai
const {chromium}=require('playwright');const path=require('path');const {loadMethods,PTS,feedBars}=require('./methods.js');
const HTML=path.resolve(process.argv[2]||'index.html'),M=loadMethods(HTML);
let nOk=0,nBad=0;const ok=(ten,dk,ct)=>{if(dk)nOk++;else nBad++;console.log((dk?'✓ ':'✗ ')+ten+(dk||ct==null?'':' · '+ct))};
const vn=s=>{const m=String(s).replace(/−/g,'-').match(/-?[\d.]+(,\d+)?/);return m?parseFloat(m[0].replace(/\./g,'').replace(',','.')):NaN};
const thuong=k=>{const q={};M[k].params.forEach(z=>{q[z.k]=z.v});return q};
/* PP6 chốt lời mà giá vẫn ngoài kênh: vào lại ngay ở giá chốt lời, không ở đỉnh/đáy kênh mà giá đã đi qua trước đó (12/2026).
   Nến 21 vào ở đỉnh kênh 101, nến 22 đi 100 → 106: chạm chốt lời 104 khi đỉnh kênh mới là 102 → vào lại ở 104 (bản trước: 102). Chiều bán lấy đối xứng giá. */
{const B=[];for(let i=0;i<20;i++)B.push({o:100,h:101,l:99,c:i%2?99.5:100.5});B.push({o:100,l:99.5,h:102,c:101.5},{o:101.5,l:100,h:106,c:105.5});
 for(const d of [1,-1]){const Bd=d>0?B:B.map(b=>({o:200-b.o,h:200-b.l,l:200-b.h,c:200-b.c}));
  const s=M.donch.make({...thuong('donch'),n:20,x:10,atr:1.5,rr:1,side:d>0?'buy':'sell',ent:'stop',hold:0,cost:0},Bd[0].o);s.B=Bd;s.trace=[];feedBars(s,Bd);
  const t=s.trace.filter(e=>e.k=='in'||e.k=='out').map(e=>e.k+' '+(+(e.e??e.y).toFixed(4))+' '+(e.m||e.why)).join(', '),w=d>0?'in 101 touch, out 104 tp, in 104 tp':'in 99 touch, out 96 tp, in 96 tp';
  ok('PP6 '+(d>0?'mua':'bán')+': chốt lời mà giá vẫn '+(d>0?'trên đỉnh':'dưới đáy')+' kênh thì vào lại ngay ở giá chốt lời',t==w,t+' (cần '+w+')')}}
/* Nến giả lập (bước ngẫu nhiên có xu hướng đổi theo đoạn) */
function nen(seed,n,p0,t0,ms,tr0){let s=seed>>>0;const r=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(r()+1e-12))*Math.cos(2*Math.PI*r()),B=[],R=x=>+x.toPrecision(8);let c=p0,tr=0;
 for(let i=0;i<n;i++){if(i%80==0)tr=tr0??[-0.004,-0.0015,0,0.0015,0.004][Math.floor(r()*5)];const o=c;c=R(o*Math.exp(tr+0.013*g()));
  B.push({ms:t0+i*ms,o,h:R(Math.max(o,c)*(1+Math.abs(g())*0.006)),l:R(Math.min(o,c)*(1-Math.abs(g())*0.006)),c})}return B}
const csv=B=>B.map(b=>[b.ms,b.o,b.h,b.l,b.c].join(',')).join('\n');
/* Lab chạy độc lập: đưa từng điểm giá O→L→H→C vào make; vốn tài khoản về 0 thì dừng ngay tại điểm giá đó (như báo cháy của Lab).
   neg: số lần tiền mặt (vốn + lãi đã chốt − giá vào các lệnh đang mở) bị âm — lưới spot có vốn phải luôn 0 */
function lab(k,q,B,n=B.length){const s=M[k].make(q,B[0].o);s.B=B;let dead=null,di=0,neg=0;
 for(;di<n&&!dead;di++){s.cb=di+1;for(const v of PTS(B[di]))if(Math.abs(v-s.x)>1e-12){s.feed(v);if(s.p.cap>0&&s.real+s.fl<=-s.p.cap){dead={c:di+1,x:v};break}
  if(s.p.cap>0&&s.not>(s.p.cap+s.real)*(1+1e-9))neg++}}
 const fe='cost' in s.p?null:(s.V?s.V*0.0005:0)+(s.log||[]).reduce((a,e)=>a+(e.q||0)*e.x*0.0005,0);return{s,dead,di,fe,neg}}
/* Số liệu hiện trên màn hình */
const doc=pg=>pg.evaluate(()=>{const t=id=>(document.getElementById(id)||{}).textContent||'';const m={};
 document.querySelectorAll('#metrics>div').forEach(d=>{m[d.children[0].textContent]=d.children[1].textContent});
 const k4=[...document.querySelectorAll('#h_k4>div')].map(d=>[d.children[0].textContent,d.children[1].textContent]);
 return{m,k4,tot:t('h_tot'),pct:document.getElementById('h_pct').hidden?null:t('h_pct'),ctpx:t('ct_px'),ctpl:t('ct_pl'),ctsub:t('ct_sub'),logN:t('d_logN'),err:t('err'),no:document.getElementById('h_no').hidden?null:t('h_no'),
  dock:document.getElementById('dock').hidden?null:{px:t('dk_px'),pl:t('dk_pl'),sub:t('dk_sub')},bars:typeof bars=='undefined'?null:bars.map(b=>[b.o,b.h,b.l,b.c])}});
/* So các số trên màn hình với kết quả chạy độc lập (2 chữ số thập phân) */
function soSanh(U,R){const s=R.s,net=s.real+s.fl,sai=[],g=(ten,ui,v,d=2)=>{const x=vn(ui);if(!(Math.abs(x-v)<=0.51*10**-d+1e-9*Math.abs(v)))sai.push(`${ten}: app ${ui} · đúng ${v.toFixed(d)}`)},
  f=re=>{const k=Object.keys(U.m).find(x=>re.test(x));return k==null?null:U.m[k]};
 g('Lợi nhuận đã chốt',f(/^Lợi nhuận đã chốt$/),s.real);g('Thả nổi',f(/^Thả nổi hiện tại$/),s.fl);g('Tổng lãi/lỗ',f(/^Tổng lãi\/lỗ$/),net);
 if(R.fe!=null){g('Phí ước tính',f(/^Phí ước tính/),-R.fe);g('Sau phí',f(/^Lãi\/lỗ sau phí/),net-R.fe)}else if(f(/^Phí ước tính/)!=null)sai.push('PP có ô Chi phí mà vẫn hiện Phí ước tính');
 g('Sụt giảm tối đa',f(/^Sụt giảm tối đa$/),s.dd);g('Lỗ thả nổi tệ nhất',f(/^Lỗ thả nổi tệ nhất$/),s.worst);g('Vốn chiếm dụng tối đa',f(/^Vốn chiếm dụng tối đa$/),s.maxNot);
 g('Lệnh/lô mở tối đa',f(/tối đa$/i)&&f(/^(Lệnh mở tối đa|Lô mua thêm đang giữ tối đa)$/),s.maxOpen,0);g('Số lần cắt/bán',f(/^(Số lần cắt lệnh|Số lần bán)$/),s.cyc,0);
 g('Ô tổng',U.tot,net);g('Dòng Giá · Tổng',U.ctpl,net);g('Giá hiện tại',U.ctpx,s.x,5);
 const pc=s.p.cap>0?net/s.p.cap*100:s.maxNot>0?net/s.maxNot*100:null;if(pc!=null)g('% vốn',U.pct,pc);
 const L=(s.log||[]).length;if(L&&vn(U.logN)!==L)sai.push(`nhật ký ${U.logN} ≠ ${L} dòng`);
 if(f(/^Lệnh đã đóng/))g('Lệnh đã đóng',f(/^Lệnh đã đóng/),s.cyc,0);if(f(/^Số dư tài khoản$/))g('Số dư tài khoản',f(/^Số dư tài khoản$/),s.p.capital+s.real);
 /* Bốn ô số dưới Tổng lãi/lỗ: không trùng tên, mỗi ô đúng số cùng tên trong “Tất cả số liệu” (ô Sụt giảm thêm dấu −) */
 if(U.k4){const ten=U.k4.map(x=>x[0]);if(ten.length!==4||new Set(ten).size!==ten.length)sai.push('4 ô số: '+ten.join(' | '));
  for(const [t,v] of U.k4)if(U.m[t]==null)sai.push('ô “'+t+'” không có trong Tất cả số liệu');else if(v.replace(/^−/,'')!==U.m[t])sai.push(`ô “${t}” ${v} ≠ ${U.m[t]}`)}
 return sai}

(async()=>{const br=await chromium.launch(),pg=await br.newPage({viewport:{width:390,height:800}}),E=[];pg.on('pageerror',e=>E.push(e.message));
 /* Nến Binance giả lập: BTCUSDT H4, 2.000 nến tới nến đang chạy */
 const H4=144e5,T1=Math.floor(Date.now()/H4)*H4,BN=nen(5,2000,30000,T1-1999*H4,H4),TO=T1-400*864e5,BO=nen(9,600,.5,TO-599*H4,H4),
  /* STEPUSDT: giá khoảng 0,0003, bước giá 0,00001 (khoảng 3% giá, như BTTC) */
  TK=1e-5,BSt=nen(13,600,3e-4,T1-599*H4,H4).map(b=>{const q=v=>+(Math.max(1,Math.round(v/TK))*TK).toPrecision(8),o=q(b.o),c=q(b.c);return{...b,o,c,h:Math.max(o,c,q(b.h)),l:Math.min(o,c,q(b.l))}});
 const HB1=36e5,BMISS=new Set([BN[1380].ms,BN[1700].ms,BN[1800].ms,BN[1900].ms]),BH1=[];
 BN.forEach((b,i)=>{if(BMISS.has(b.ms))return;const m=i==BN.length-1?2:4,R=x=>+x.toPrecision(8),cs=[];for(let j=1;j<m;j++){const w=Math.sin(i*12.9898+j*78.233)*0.5;cs.push(R(Math.min(b.h,Math.max(b.l,b.o+(b.c-b.o)*j/m+w*(b.h-b.l)*0.6))))}cs.push(b.c);
  const jh=(i*7)%m;let jl=(i*3+1)%m;if(jl===jh)jl=(jl+1)%m;let o=b.o;cs.forEach((c,j)=>{BH1.push({ms:b.ms+j*HB1,o,c,h:j===jh?b.h:Math.max(o,c),l:j===jl?b.l:Math.min(o,c)});o=c})});
 await pg.route('**/*',r=>{const u=new URL(r.request().url()),q=u.searchParams;if(u.protocol==='file:')return r.continue();
  /* OLDUSDT: mã đã ngừng giao dịch, nến cuối cách đây 400 ngày (Binance vẫn trả nến cũ) */
  const NB={BTCUSDT:BN,OLDUSDT:BO,STEPUSDT:BSt}[q.get('symbol')];
  if(u.host.includes('binance')&&u.pathname=='/api/v3/klines'&&NB&&q.get('interval')=='4h'){const end=+q.get('endTime')||Infinity,lim=+q.get('limit')||500;
   const A=NB.filter(b=>b.ms<=end).slice(-lim).map(b=>[b.ms,String(b.o),String(b.h),String(b.l),String(b.c),'1',b.ms+H4-1]);return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(A)})}
  /* Nến H1 của BTCUSDT dựng từ nến H4 (khớp mở, cao, thấp, đóng; nến cao / thấp nằm ở nến H1 tùy nến, có khi ngược giả định), thiếu ở 3 nến H4 */
  if(u.host.includes('binance')&&u.pathname=='/api/v3/klines'&&q.get('symbol')=='BTCUSDT'&&q.get('interval')=='1h'){const s0=+q.get('startTime')||0,e0=+q.get('endTime')||Infinity,lim=+q.get('limit')||500;
   const A=BH1.filter(b=>b.ms>=s0&&b.ms<=e0).slice(0,lim).map(b=>[b.ms,String(b.o),String(b.h),String(b.l),String(b.c),'1',b.ms+HB1-1]);return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(A)})}
  /* Giá hiện tại (nến ngày mới nhất) cho dòng “Mỗi lệnh ≈ …”: giá đóng nến cuối của mã */
  if(u.host.includes('binance')&&u.pathname=='/api/v3/klines'&&NB&&q.get('interval')=='1d'){const b=NB[NB.length-1];return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify([[b.ms,String(b.o),String(b.h),String(b.l),String(b.c),'1',b.ms+864e5-1]])})}
  return r.abort()});
 await pg.goto('file://'+HTML);await pg.waitForTimeout(500);await pg.click('#tbLab');
 const W=ms=>pg.waitForTimeout(ms);
 const moThietLap=async()=>{if(await pg.$eval('#labSetup',e=>e.hidden))await pg.click('#setupB')};
 /* Điền thông số (app nhớ số đã nhập của từng phương pháp, nên chạy() điền đủ: mặc định + số của bài thử; ô thiếu chỉ được phép với số mặc định) */
 const datP=(o,md={})=>pg.evaluate(([o,md])=>{for(const [k,v] of Object.entries({...md,...o})){const e=document.getElementById('p_'+k);if(!e){if(k in o)throw Error('không có ô p_'+k);continue}e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}},[o,md]);
 const datSpd=v=>pg.evaluate(v=>{document.getElementById('spd').value=v},v);
 /* Chọn phương pháp, nguồn Tự nhập với CSV, thông số; tốc độ chọn trước rồi bấm Chạy */
 const chay=async(k,p,B,spd='0')=>{await moThietLap();await pg.selectOption('#method',k);await pg.click('#srcSeg [data-s=tu]');await pg.fill('#csv',csv(B));await datP(p,thuong(k));
  await datSpd(spd);await pg.click('#reset');await W(spd=='0'?300:50)};
 const H1=36e5,T0=Date.UTC(2025,0,1);

 console.log('— Chạy hết dữ liệu: số trên màn hình so với code phương pháp chạy độc lập');
 const BS=nen(17,400,100,T0,H4),BD=nen(23,400,100,T0,H4);
 const CF=[['buygrid',{mode:'pct',step:1,qty:1,max:20,cap:0}],['sellgrid',{mode:'pct',step:1.5,qty:2,max:10,cap:0}],['bothgrid',{mode:'pct',step:1,qty:1,max:15,cap:0}],
  ['buyrb',{mode:'pct',step:2,qty:1,max:10,cap:3000}],['infinity',{mode:'pct',step:1,split:70,capital:10000}],['donch',{cost:0.1,risk:1}],['crt',{tfz:'data',ema:0,cost:0.1,cond:'wick',b2w:1}]];
 for(const [k,p] of CF){await chay(k,p,BS);const U=await doc(pg),q={...thuong(k),...p},R=lab(k,q,BS);
  const bOk=U.bars&&U.bars.length==BS.length&&U.bars.every((b,i)=>b.join()==[BS[i].o,BS[i].h,BS[i].l,BS[i].c].join());
  const sai=soSanh(U,R);if(!bOk)sai.unshift('nến app đọc từ CSV khác dữ liệu đã nhập');if(!U.ctsub.includes(`Nến ${BS.length}/${BS.length}`))sai.push('dòng nến: '+U.ctsub);
  ok(`${k} ${JSON.stringify(p)}: số liệu, ô tổng, % vốn, dòng Giá · Tổng, nhật ký khớp (${R.s.cyc} lần cắt/đóng, ${(R.s.log||[]).length} dòng nhật ký${R.fe!=null?', phí ước tính '+R.fe.toFixed(2):''})`,!sai.length&&R.s.log&&R.s.log.length>0,sai.slice(0,4).join(' | ')||'không có giao dịch nào')}

 console.log('— Tài khoản cháy');
 /* Lưới bán (CFD) giá tăng: lỗ làm vốn về 0 → cháy */
 {const B=nen(31,300,100,T0,H4,0.006),p={mode:'pct',step:1,qty:3,max:0,cap:250};await chay('sellgrid',p,B);const U=await doc(pg),R=lab('sellgrid',{...thuong('sellgrid'),...p},B);
  const sai=R.dead?soSanh(U,R):['bộ thử không cháy'];if(R.dead){if(!U.err.includes('ở nến '+R.dead.c))sai.push('báo cháy: '+U.err.slice(0,90)+' · đúng nến '+R.dead.c);if(!U.ctsub.includes('TÀI KHOẢN CHÁY'))sai.push('dòng nến không ghi cháy');
   if(!U.ctsub.includes(`Nến ${R.dead.c}/`))sai.push('dừng ở '+U.ctsub+' · đúng nến '+R.dead.c);
   /* Hoàn tác nến cháy: về hết nến trước, không còn cháy */
   await pg.click('#undo');const V=await doc(pg),Q=lab('sellgrid',{...thuong('sellgrid'),...p},B,R.dead.c-1);sai.push(...soSanh(V,Q).map(x=>'hoàn tác: '+x));
   if(Q.dead||V.ctsub.includes('CHÁY')||!V.ctsub.includes(`Nến ${R.dead.c-1}/`))sai.push('hoàn tác: '+V.ctsub)}
  ok(`Vốn tài khoản 250 về 0 thì dừng đúng điểm giá đó (nến ${R.dead&&R.dead.c}), báo cháy, số không chạy tiếp; hoàn tác về nến trước`,!sai.length,sai.slice(0,4).join(' | '))}

 console.log('— Thiếu tiền mặt (lưới spot)');
 /* Lưới mua giá giảm: tiền mặt không đủ thì bỏ lệnh mua, không dừng, lệnh cũ vẫn giữ; tiền mặt không bao giờ âm; PP1 và PP4 */
 for(const [k,dr] of [['buygrid',-0.006],['buyrb',0.006]]){const B=nen(31,300,100,T0,H4,dr),p={mode:'pct',step:1,qty:0.5,max:0,cap:250};await chay(k,p,B);
  const U=await doc(pg),q={...thuong(k),...p},R=lab(k,q,B),R0=lab(k,{...q,cap:0},B),sai=soSanh(U,R);
  if(R.dead)sai.push('mô phỏng dừng ở nến '+R.dead.c);if(!(R.s.cs>0))sai.push('bài thử: không có lệnh nào bị bỏ');if(R.neg)sai.push(R.neg+' lần tiền mặt âm');
  if(!(R0.s.maxNot>R.s.maxNot))sai.push('bài thử: không vốn thì vốn chiếm dụng phải lớn hơn');if(!U.ctsub.includes(`Nến ${B.length}/`))sai.push('không chạy hết: '+U.ctsub);if(/CHÁY|HẾT/.test(U.ctsub))sai.push('dòng nến: '+U.ctsub);
  const m=await pg.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#metrics>div')].map(d=>[d.children[0].textContent,d.children[1].textContent])));
  if(vn(m['Lệnh mua bỏ vì thiếu tiền mặt'])!==R.s.cs)sai.push('lệnh bỏ: app '+m['Lệnh mua bỏ vì thiếu tiền mặt']+' · đúng '+R.s.cs);
  const c=250+R.s.real-R.s.not;if(!(Math.abs(vn(m['Tiền mặt hiện có'])-c)<0.006))sai.push('tiền mặt: app '+m['Tiền mặt hiện có']+' · đúng '+c.toFixed(2));
  ok(`${k}: vốn 250, thiếu tiền mặt thì bỏ lệnh mua (${R.s.cs} lệnh), chạy hết dữ liệu, tiền mặt không âm; số khớp, có dòng “Tiền mặt hiện có”, “Lệnh mua bỏ vì thiếu tiền mặt”`,!sai.length,sai.slice(0,4).join(' | '))}

 console.log('— Chạy từng nến, hoàn tác, thanh điều khiển nổi');
 {const p={mode:'pct',step:1,qty:1,max:20,cap:0};await chay('buygrid',p,BD,'700');await pg.click('#pause');
  const q={...thuong('buygrid'),...p},sai=[];let U=await doc(pg);if(!U.ctsub.includes('Nến 0/'))sai.push('sau khi dừng ngay: '+U.ctsub);
  for(let i=0;i<5;i++)await pg.click('#nxt');U=await doc(pg);sai.push(...soSanh(U,lab('buygrid',q,BD,5)).map(x=>'5 nến: '+x));if(!U.ctsub.includes('Nến 5/'))sai.push('sau 5 lần ⏭: '+U.ctsub);
  await pg.click('#undo');U=await doc(pg);sai.push(...soSanh(U,lab('buygrid',q,BD,4)).map(x=>'hoàn tác: '+x));if(!U.ctsub.includes('Nến 4/'))sai.push('sau hoàn tác: '+U.ctsub);
  ok('⏭ 1 nến ×5 rồi ↶ Hoàn tác: số đúng sau 5 nến và sau 4 nến',!sai.length,sai.slice(0,4).join(' | '));
  await pg.evaluate(()=>scrollTo(0,document.body.scrollHeight));await W(300);U=await doc(pg);const s2=[];
  if(!U.dock)s2.push('không hiện thanh nổi khi khung gốc cuộn khỏi màn hình');else{await pg.click('#dock [data-c=nxt]');await W(200);U=await doc(pg);
   if(!U.ctsub.includes('Nến 5/'))s2.push('nút ⏭ của thanh nổi: '+U.ctsub);if(!U.dock||U.dock.sub!==U.ctsub||U.dock.pl!==U.ctpl||U.dock.px!==U.ctpx)s2.push('thanh nổi khác khung gốc: '+JSON.stringify(U.dock)+' / '+U.ctsub)}
  /* Đang xem “Cách hoạt động” (mở, trên màn hình): thanh nổi ẩn để không che hàng nút của video; đóng mục thì hiện lại */
  await pg.evaluate(()=>{const n=document.getElementById('d_notes');n.open=true;const v=document.getElementById('demo');if(v)v.open=true;n.scrollIntoView()});await W(400);
  if((await doc(pg)).dock)s2.push('thanh nổi che “Cách hoạt động” đang mở');
  await pg.evaluate(()=>{document.getElementById('d_notes').open=false;scrollTo(0,document.body.scrollHeight)});await W(400);
  if(!(await doc(pg)).dock)s2.push('đóng “Cách hoạt động” mà thanh nổi không hiện lại');
  await pg.evaluate(()=>scrollTo(0,0));await W(300);if((await doc(pg)).dock)s2.push('thanh nổi vẫn hiện khi khung gốc trên màn hình');
  ok('Thanh điều khiển nổi: hiện khi khung gốc cuộn khỏi màn hình, nút gọi lại nút gốc, cùng dòng số, ẩn khi cuộn lại và khi đang xem “Cách hoạt động”',!s2.length,s2.join(' | '))}

 console.log('— Video minh hoạ theo thông số đang nhập');
 {await pg.reload();await W(500);const sai=[];
  /* Lúc mở app video dựng trước khi ô thông số hiện ra: từng báo “Không chạy được … reading 'value'” */
  const xem=async()=>pg.evaluate(()=>{const d=document.getElementById('demo');return{an:d.hidden,ex:!!document.getElementById('demoM'),t:(document.getElementById('demoT')||{}).textContent||'',w:document.getElementById('demoW').hidden?'':document.getElementById('demoW').textContent}});
  let v=await xem();if(v.an||/Không chạy được/.test(v.t))sai.push('mở app: '+(v.an?'video ẩn':v.t));if(v.ex)sai.push('còn thanh chọn Ví dụ / Thông số của tôi');
  for(const k of await pg.evaluate(()=>Object.keys(METHODS))){await pg.selectOption('#method',k);await W(150);v=await xem();
   if(v.an||/Không chạy được|undefined|NaN/.test(v.t))sai.push(k+': '+(v.an?'video ẩn':v.t.slice(0,80)));if(v.w)sai.push(k+': '+v.w.slice(0,80))}
  ok('Video minh hoạ: dựng theo thông số đang nhập ngay khi mở app và với cả 7 phương pháp, không còn chế độ Ví dụ',!sai.length,sai.slice(0,4).join(' | '))}

 /* Bước Tổng kết: lý do tình huống không có trong video hiện thành danh sách riêng, không nối vào câu tổng kết; lưới không giới hạn lệnh và chưa nhập vốn phải có lý do.
    Bản dịch: mọi lý do dịch được với ngưỡng bất kỳ (câu PP7 “luôn đạt ≤ X%” từng chỉ dịch được khi X = 100) */
 {const sai=[],cuoi=async(P,k,v)=>{await P.selectOption('#method',k);await P.evaluate(v=>{for(const [q,x] of Object.entries(v)){const e=document.getElementById('p_'+q);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}},v);await P.waitForTimeout(450);
   await P.evaluate(()=>{document.getElementById('d_notes').open=true;document.getElementById('demo').open=true;const s=document.getElementById('demoCh'),o=[...s.options].pop();if(o){s.value=o.value;s.dispatchEvent(new Event('change'))}});await P.waitForTimeout(250);
   return P.evaluate(()=>({cap:[...document.getElementById('demoT').childNodes].filter(n=>!(n.classList&&n.classList.contains('dls'))).map(n=>n.textContent).join(''),ls:[...document.querySelectorAll('#demoT ul.dls li')].map(e=>e.textContent),all:document.getElementById('demoT').innerText}))};
  let v=await cuoi(pg,'buygrid',{max:0,cap:0});
  if(v.ls.length!=2||!v.ls.some(t=>/Tối đa lệnh mở = 0/.test(t))||!v.ls.some(t=>/Chưa nhập Vốn tài khoản/.test(t)))sai.push('PP1 không giới hạn, chưa nhập vốn: '+JSON.stringify(v.ls));
  if(/Chưa nhập|Tối đa lệnh mở/.test(v.cap))sai.push('lý do còn nối vào câu tổng kết: '+v.cap.slice(0,80));
  v=await cuoi(pg,'buygrid',{max:5,cap:510});if(v.ls.length)sai.push('PP1 đủ tình huống mà vẫn có lý do: '+JSON.stringify(v.ls));
  const cx=await br.newContext({viewport:{width:390,height:800}}),P=await cx.newPage();await P.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  await P.goto('file://'+HTML);await P.evaluate(()=>localStorage.setItem('tl_set',JSON.stringify({lang:'en'})));await P.reload();await P.waitForTimeout(500);
  for(const [k,x] of [['crt',{pat:'both',b2p:50}],['crt',{pat:'sw',b2p:150}],['buygrid',{max:0,cap:0}],['buygrid',{max:2,cap:0}]]){const r=await cuoi(P,k,x);
   const vn=r.all.split('\n').filter(t=>/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t));if(vn.length)sai.push('en '+k+' '+JSON.stringify(x)+': '+vn[0].slice(0,80))}
  await cx.close();
  ok('Video, bước Tổng kết: lý do tình huống không có trong video là danh sách riêng (lưới không giới hạn lệnh, chưa nhập vốn có lý do), dịch đủ với ngưỡng bất kỳ',!sai.length,sai.slice(0,4).join(' | '))}

 console.log('— Bấm tay');
 {await moThietLap();await pg.selectOption('#method','buygrid');await pg.click('#srcSeg [data-s=tay]');await pg.fill('#p0','100');const p={mode:'pct',step:1,qty:1,max:20,cap:0};await datP(p,thuong('buygrid'));
  await pg.click('#reset');await W(100);const seq=[1,1,1,-1,-1,-1,-1,-1];for(const d of seq)await pg.click(d>0?'#up':'#dn');
  const q={...thuong('buygrid'),...p},chay2=n=>{const s=M.buygrid.make(q,100);let k=0;for(const d of seq.slice(0,n)){k+=d;s.feed(100+k)}return{s,fe:(s.log||[]).reduce((a,e)=>a+(e.q||0)*e.x*0.0005,0)}};
  let U=await doc(pg);const sai=soSanh(U,chay2(8)).map(x=>'8 lần bấm: '+x);await pg.click('#ctM [data-c=undo]');U=await doc(pg);sai.push(...soSanh(U,chay2(7)).map(x=>'hoàn tác: '+x));
  const lad=await pg.$eval('#d_lad',e=>e.open);if(!lad)sai.push('không tự mở “Thang giá và lệnh đang mở”');
  ok('Bấm tay ▲×3 ▼×5 rồi hoàn tác: giá đi đúng từng mắc, số đúng; tự mở thang giá',!sai.length,sai.slice(0,4).join(' | '))}

 console.log('— Ô Bộ thông số');
 {await moThietLap();await pg.selectOption('#method','donch');const sai=[],vis=s=>pg.$eval(s,e=>!e.hidden);
  if(!await pg.$eval('#srcSeg [data-s=tay]',e=>e.disabled))sai.push('PP6 không khóa Bấm tay');
  if(!await vis('#p__sw'))sai.push('PP6 không hiện ô Bộ thông số');
  await pg.selectOption('#p__set','ref');const v=await pg.evaluate(()=>['n','x','atr','rr'].map(k=>+document.getElementById('p_'+k).value));const rf=M.donch.opt.ref;
  if(v.join()!==[rf.n,rf.x,rf.atr,rf.rr].join())sai.push('chọn Đề xuất chung: '+v+' ≠ '+[rf.n,rf.x,rf.atr,rf.rr]);
  await datP({n:rf.n+1});const st=await pg.$eval('#p__set',e=>e.value+'|'+(e.options[e.selectedIndex]||{textContent:'(không chọn dòng nào)'}).textContent);if(st!=='|Đã sửa tay')sai.push('sửa tay: ô chọn ghi '+st);
  await pg.selectOption('#method','buygrid');if(await vis('#p__sw'))sai.push('lưới không có bộ khác mà vẫn hiện ô chọn');
  if(!await vis('#p__dw'))sai.push('lưới đang giữ số đã sửa ở bài trước mà không hiện “Về mặc định”');else await pg.click('#p__def');
  const d=thuong('buygrid').step;if(await vis('#p__dw'))sai.push('“Về mặc định” hiện khi đang đúng mặc định');
  if(!await pg.evaluate(D=>Object.entries(D).every(([k,v])=>{const e=document.getElementById('p_'+k);return !e||e.value==String(v)}),thuong('buygrid')))sai.push('“Về mặc định” không đưa mọi ô về mặc định');await datP({step:d+1});if(!await vis('#p__dw'))sai.push('sửa số mà không hiện “Về mặc định”');
  await pg.click('#p__def');const s2=+await pg.$eval('#p_step',e=>e.value);if(s2!==d)sai.push('Về mặc định: bước '+s2+' ≠ '+d);if(await vis('#p__dw'))sai.push('“Về mặc định” chưa ẩn sau khi bấm');
  ok('Bộ thông số: Đề xuất chung điền đúng, sửa tay ghi “Đã sửa tay”, “↺ Về mặc định” chỉ hiện khi đã sửa; PP6 khóa Bấm tay',!sai.length,sai.join(' | '))}

 console.log('— Lưu để so sánh');
 {const p={mode:'pct',step:1,qty:1,max:20,cap:1000};await chay('buygrid',p,BS);await pg.click('#save');const R=lab('buygrid',{...thuong('buygrid'),...p},BS),net=R.s.real+R.s.fl;
  const C=await pg.$$eval('#cmp .kc',K=>K.map(k=>[k.querySelector('.kt').textContent,k.querySelector('.kn b').textContent,(k.querySelector('.kn span')||{}).textContent||'']));const sai=[];
  const hold=(BS[BS.length-1].c/BS[0].o-1)*100;
  if(C.length!==2)sai.push(C.length+' thẻ (cần 2: kịch bản + chỉ giữ sản phẩm)');else{if(Math.abs(vn(C[0][1])-net)>0.006)sai.push('thẻ kịch bản '+C[0][1]+' ≠ '+net.toFixed(2));
   if(Math.abs(vn(C[0][2])-net/1000*100)>0.006)sai.push('% vốn '+C[0][2]);if(Math.abs(vn(C[1][1])-hold)>0.006)sai.push('chỉ giữ '+C[1][1]+' ≠ '+hold.toFixed(2)+'%')}
  const ls=await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_saved')||'[]').length);if(ls!==2)sai.push('tl_saved có '+ls+' mục');
  const bam=()=>pg.$eval('#clr',e=>e.click());await bam();const c1=await pg.$$eval('#cmp .kc',K=>K.length);await bam();const c2=await pg.$$eval('#cmp .kc',K=>K.length);if(c1!==2||c2!==0)sai.push(`xóa: sau 1 lần ${c1}, sau 2 lần ${c2}`);
  ok('Lưu để so sánh: thẻ kịch bản và “Chỉ giữ sản phẩm” đúng số, lưu ở tl_saved, xóa phải bấm hai lần',!sai.length,sai.join(' | '))}

 console.log('— Không có lệnh nào');
 {const B=nen(41,300,100,T0,H1);await chay('crt',{tfz:'4h',ema:200,cost:0.1},B);const U=await doc(pg);
  ok('PP7 lọc EMA200 vùng H4 với 300 nến H1: nêu lý do “cần hơn 800 nến”',U.no&&/cần hơn 800 nến/.test(U.no),U.no||'không có dòng lý do')}

 console.log('— Nguồn Nến Binance');
 {await moThietLap();await pg.selectOption('#method','donch');await pg.click('#srcSeg [data-s=bn]');await datP({cost:0.1,risk:1},thuong('donch'));
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);if(![...(e.options||[{value:v}])].some(o=>o.value==v))e.insertAdjacentHTML('beforeend',`<option value="${v}">${v}</option>`);e.value=v;(e.onchange||(()=>{}))();e.dispatchEvent(new Event('change'))};
   S('b_sym','BTCUSDT');S('b_tf','4h');S('b_rg','n');S('b_n','1500')});
  await datSpd('0');await pg.click('#reset');await pg.waitForFunction(()=>!document.getElementById('res').hidden||document.getElementById('b_err').textContent,null,{timeout:15000});await W(300);
  const U=await doc(pg),B=BN.slice(-1500),sai=[];const be=await pg.$eval('#b_err',e=>e.textContent);if(be)sai.push(be);
  /* Chạy xong (Tức thì): khung điều khiển gọn lại, không giữ chiều cao lúc còn nút ▶ ⏭ và ô Tốc độ (từng để trống khoảng 40 px dưới ↶ Hoàn tác) */
  const hc=await pg.evaluate(()=>{const e=document.getElementById('labCtl'),a=e.getBoundingClientRect().height,m=e.style.minHeight;e.style.minHeight='';const b=e.getBoundingClientRect().height;e.style.minHeight=m;return{a,b}});
  if(hc.a-hc.b>=1)sai.push(`khung điều khiển cao ${hc.a.toFixed(0)} px, đúng ${hc.b.toFixed(0)} px (khoảng trống sau khi chạy xong)`);
  if(!U.bars||U.bars.length!==1500||!U.bars.every((b,i)=>b.join()==[B[i].o,B[i].h,B[i].l,B[i].c].join()))sai.push('nến đã tải khác nến Binance ('+(U.bars||[]).length+')');
  else sai.push(...soSanh(U,lab('donch',{...thuong('donch'),cost:0.1,risk:1},B)));
  const sd=await pg.$eval('#sumData',e=>e.textContent);if(/ngừng/.test(sd))sai.push('mã đang giao dịch bị ghi là đã ngừng: '+sd);if(/bước giá/i.test(sd+await pg.$eval('#b_stat',e=>e.textContent)))sai.push('BTC bị báo bước giá lớn: '+sd);
  ok('Nguồn Nến Binance: tải đúng 1.500 nến H4 mới nhất (2 lần tải, lùi theo endTime), chạy PP6 ra đúng số, chạy xong khung điều khiển gọn lại',!sai.length,sai.slice(0,4).join(' | '))}
 {await moThietLap();await pg.evaluate(()=>{const e=document.getElementById('b_sym');if(![...e.options].some(o=>o.value=='OLDUSDT'))e.insertAdjacentHTML('beforeend','<option value="OLDUSDT">OLDUSDT</option>');e.value='OLDUSDT';(e.onchange||(()=>{}))();e.dispatchEvent(new Event('change'));
   const n=document.getElementById('b_n');n.value='300';n.dispatchEvent(new Event('change'));n.dispatchEvent(new Event('input'))});
  await pg.click('#reset');await pg.waitForFunction(()=>/OLDUSDT/.test(document.getElementById('sumData').textContent)||document.getElementById('b_err').textContent,null,{timeout:15000});await W(300);
  const U=await doc(pg),z=BO[BO.length-1].ms,d=new Date(z),q=v=>String(v).padStart(2,'0'),ng=q(d.getDate())+'/'+q(d.getMonth()+1)+'/'+d.getFullYear(),sd=await pg.$eval('#sumData',e=>e.textContent),sai=[];
  if(!sd.includes('ngừng giao dịch từ '+ng))sai.push('dòng Dữ liệu: '+sd+' · đúng ngừng giao dịch từ '+ng);if(!U.bars||U.bars.length!==300||U.bars[299][3]!==BO[599].c)sai.push('nến đã tải khác 300 nến cuối của mã');
  ok('Nến Binance của mã đã ngừng giao dịch: tải 300 nến cuối (cũ), dòng Dữ liệu ghi “ngừng giao dịch từ '+ng+'”',!sai.length,sai.join(' | '))}

 {await moThietLap();await pg.evaluate(()=>{const e=document.getElementById('b_sym');if(![...e.options].some(o=>o.value=='STEPUSDT'))e.insertAdjacentHTML('beforeend','<option value="STEPUSDT">STEPUSDT</option>');e.value='STEPUSDT';(e.onchange||(()=>{}))();e.dispatchEvent(new Event('change'))});
  await pg.click('#reset');await pg.waitForFunction(()=>/STEPUSDT/.test(document.getElementById('sumData').textContent)||document.getElementById('b_err').textContent,null,{timeout:15000});await W(300);
  /* Đúng: bước giá = TK, % theo giá đóng nến cuối; nến không đổi giá = cao = thấp trong 300 nến cuối */
  const A=BSt.slice(-300),pc=TK/A[A.length-1].c*100,fl=A.filter(b=>b.h<=b.l).length/A.length,f2=v=>String(+v.toFixed(2)).replace('.',','),
   sd=await pg.$eval('#sumData',e=>e.textContent),st=await pg.$eval('#b_stat',e=>e.textContent),sai=[];
  if(!(pc>=1))sai.push('bài thử: bước giá chỉ '+f2(pc)+'%');
  if(!sd.includes('bước giá '+f2(pc)+'% giá'))sai.push('dòng Dữ liệu: '+sd+' · đúng bước giá '+f2(pc)+'% giá');
  const dung='Bước giá khoảng '+f2(pc)+'% giá'+(fl>=.2?', '+Math.round(fl*100)+'% số nến không đổi giá':'')+': giá nhảy từng nấc lớn, kết quả chạy thử không đáng tin.';
  if(!st.includes(dung))sai.push('lời báo: '+st+' · đúng '+dung);
  ok('Nến Binance của mã bước giá khoảng 3% giá (như BTTC): dòng Dữ liệu ghi bước giá, lời báo ghi % nến không đổi giá và “không đáng tin”',!sai.length,sai.join(' | '))}

 console.log('— Giá rất nhỏ');
 {const B=nen(53,300,3.2e-6,T0,H4),p={mode:'pct',step:1,qty:1,max:20,cap:0};await chay('buygrid',p,B);const U=await doc(pg),R=lab('buygrid',{...thuong('buygrid'),...p},B),sai=soSanh(U,R);
  if(!(Math.abs(vn(U.ctpx)/R.s.x-1)<1e-3))sai.push('giá hiện tại: app '+U.ctpx+' · đúng '+R.s.x);
  const L=await pg.$$eval('#lad .lr b',L=>L.map(b=>b.textContent));if(L.length<5)sai.push('thang giá chỉ có '+L.length+' dòng');if(new Set(L).size!==L.length)sai.push('thang giá có mắc trùng giá: '+L.slice(0,4).join(', '));if(L.some(t=>!(vn(t)>0)))sai.push('thang giá có mắc ghi 0: '+L.slice(0,4).join(', '));
  const T=await pg.$eval('#tabLab',e=>e.innerText),m=T.match(/(^|[^\d,.])[−+-]0([^\d,.]|$)/m);if(m)sai.push('có “-0” hoặc “+0”: …'+T.slice(Math.max(0,m.index-30),m.index+10).replace(/\n/g,' ')+'…');
  /* Ô Tổng, dòng Giá · Tổng, Tổng lãi/lỗ trong “Tất cả số liệu”: lãi/lỗ dưới 1 giữ chữ số có nghĩa (từng ghi 0 cạnh “−0,49%”); hiện 0 thì không tô màu */
  {const net=R.s.real+R.s.fl,Q=await pg.evaluate(()=>{const g=id=>document.getElementById(id);return{tot:g('h_tot').textContent,tc:g('h_tot').className,pl:g('ct_pl').textContent,
    m:[...g('metrics').children].map(d=>[d.children[0].textContent,d.children[1].textContent,d.children[1].className])}}),mt=(Q.m.find(x=>x[0]=='Tổng lãi/lỗ')||[])[1];
   if(!(net!==0&&Math.abs(net)<1e-3))sai.push('bài thử: lãi/lỗ '+net+' không đủ nhỏ');
   for(const [n,t] of [['ô Tổng',Q.tot],['dòng Giá · Tổng',Q.pl],['Tổng lãi/lỗ (Tất cả số liệu)',mt]])if(!(Math.abs(vn(t)/net-1)<2e-3))sai.push(n+': app '+t+' · đúng '+(+net.toPrecision(4)));
   const z=Q.m.filter(x=>x[1]=='0'&&/pos|neg/.test(x[2])).map(x=>x[0]);if(z.length)sai.push('số hiện 0 mà tô màu: '+z.join(', '));if(/pos|neg/.test(Q.tc)&&Q.tot=='0')sai.push('ô Tổng hiện 0 mà tô màu')}
  ok('Giá khoảng 0,0000032 (lưới 1%, 1 đơn vị mỗi lệnh: lãi/lỗ cỡ 0,0000001): giá hiện tại và thang giá đủ 4 chữ số có nghĩa, mắc không trùng, số làm tròn về 0 ghi 0, không ghi “-0”, “+0”; ô Tổng, dòng Giá · Tổng, Tổng lãi/lỗ giữ 4 chữ số có nghĩa; số hiện 0 không tô màu; số khớp code',!sai.length,sai.slice(0,4).join(' | '))}

 console.log('— Giá trị mỗi lệnh của lưới');
 {const B=nen(61,200,250,T0,H4),sai=[],qv=()=>pg.evaluate(()=>{const e=document.getElementById('p__qv');return e?(e.hidden?'':document.getElementById('p__qt').textContent):null}),
   so=(t,v,w,n)=>{const m=(t||'').match(/^Mỗi lệnh ≈ (\S+) tiền mặt \((.+) (\S+)\)$/);if(!m||!(Math.abs(vn(m[1])/v-1)<1e-3)||m[2]!==w||!(Math.abs(vn(m[3])/(v/n)-1)<1e-3))sai.push('dòng mỗi lệnh: “'+t+'” · đúng ≈ '+(+v.toPrecision(5))+', '+w)},
   qty=v=>pg.evaluate(v=>{const e=document.getElementById('p_qty');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},v);
  await chay('buygrid',{mode:'pct',step:1,qty:2,max:20,cap:0},B);so(await qv(),2*B[0].o,'giá khởi tạo',2);
  await qty(0.5);so(await qv(),0.5*B[0].o,'giá khởi tạo',0.5);
  await qty(0);if(await qv())sai.push('số lượng 0 mà vẫn hiện: '+await qv());await qty(2);
  /* Bấm tay: theo ô Giá khởi tạo */
  await moThietLap();await pg.click('#srcSeg [data-s=tay]');await pg.fill('#p0','300');so(await qv(),600,'giá khởi tạo',2);
  /* Nguồn Binance, ô dữ liệu đang là dữ liệu tự nhập: theo giá hiện tại của mã đang chọn */
  await pg.fill('#p0','');await pg.click('#srcSeg [data-s=bn]');
  await pg.evaluate(()=>{const e=document.getElementById('b_sym');if(![...e.options].some(o=>o.value=='BTCUSDT'))e.insertAdjacentHTML('beforeend','<option value="BTCUSDT">BTCUSDT</option>');e.value='BTCUSDT';e.dispatchEvent(new Event('change'))});
  await W(400);so(await qv(),2*BN[BN.length-1].c,'giá hiện tại BTCUSDT',2);
  /* “Chia đều vốn”: chỉ hiện khi có Vốn tài khoản và Tối đa lệnh mở; bấm thì số lượng = vốn ÷ (số lệnh khi đủ × giá), làm tròn xuống 4 chữ số có nghĩa, rồi ẩn */
  {const dat=o=>pg.evaluate(o=>{for(const [k,v] of Object.entries(o)){const e=document.getElementById('p_'+k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}},o),
    nut=()=>pg.$eval('#p__qf',e=>!e.hidden),d4=v=>{const u=10**(Math.floor(Math.log10(v))-3);return +(Math.floor(v/u+1e-9)*u).toPrecision(4)};
   await pg.click('#srcSeg [data-s=tu]');
   for(const [k,two] of [['buygrid',1],['bothgrid',2]]){await pg.selectOption('#method',k);await dat({qty:1,cap:0,max:10});if(await nut())sai.push(k+': vốn 0 mà có nút Chia đều vốn');
    /* vốn chọn để số lượng ≈ 1,23456: làm tròn lên (1,235) sẽ vượt vốn khi đủ lệnh */
    const C=+(1.23456*two*10*B[0].o).toFixed(2);await dat({cap:C,max:0});if(await nut())sai.push(k+': tối đa 0 mà có nút Chia đều vốn');
    await dat({max:10});if(!await nut()){sai.push(k+': không có nút Chia đều vốn');continue}
    await pg.click('#p__qf');const q=+await pg.$eval('#p_qty',e=>e.value),d=d4(C/(two*10)/B[0].o);
    if(q!==d)sai.push(k+': Chia đều vốn điền '+q+' · đúng '+d);if(await nut())sai.push(k+': đã chia đều mà nút vẫn hiện');
    if(q*two*10*B[0].o>C)sai.push(k+': đủ lệnh vượt vốn')}}
  for(const k of ['sellgrid','bothgrid','buyrb']){await pg.selectOption('#method',k);await pg.click('#srcSeg [data-s=tu]');if(!await qv())sai.push(k+': không có dòng mỗi lệnh')}
  for(const k of ['infinity','donch','crt']){await pg.selectOption('#method',k);if(await qv()!==null)sai.push(k+': có dòng mỗi lệnh')}
  ok('Lưới: “Mỗi lệnh ≈ … tiền mặt” = số lượng × giá khởi tạo (Tự nhập, đổi số lượng, Bấm tay theo ô Giá khởi tạo), Binance chưa tải mã thì theo giá hiện tại; PP2–PP4 có, PP5–PP7 không; “Chia đều vốn” chỉ hiện khi có vốn và tối đa lệnh, điền đúng số lượng (PP3: hai chiều)',!sai.length,sai.join(' | '))}


 console.log('— Biểu đồ nến');
 /* Chạy độc lập: điểm khớp theo nến (S.ev, chỉ số nến của điểm giá), mức cắt lỗ / chốt lời của từng lệnh ở mỗi nến dựng lại từ nhật ký sự kiện
    (vào, dời cắt lỗ, thoát), kênh vào tính lại từ định nghĩa (đỉnh / đáy N nến trước), EMA tính lại từ giá đóng */
 const banDo=(k,q,B)=>{const s=M[k].make(q,B[0].o);s.B=B;s.trace=[];const ev=B.map(()=>[]);
  /* Lệnh có mặt trong từng nến (PP6, PP7): giá vào, lệnh mới vào trong nến hay có sẵn, cắt lỗ / chốt lời đọc ở cuối nến */
  const PI=B.map(()=>[]),SG=[];let cur=null;
  if(s.noLad){const os=s.open.set.bind(s.open);s.open.set=(kk,v)=>{if(cur&&!cur.has(v))cur.set(v,{P:v,e:v.e,nw:1});return os(kk,v)}}
  for(let di=0;di<B.length;di++){s.cb=di+1;cur=new Map();for(const P of s.open.values())cur.set(P,{P,e:P.e,nw:0});
   for(const v of PTS(B[di]))if(Math.abs(v-s.x)>1e-12){const n=s.ev.length,nl=(s.log||[]).length;s.feed(v);for(const m of s.ev.slice(n))ev[di].push([m.x,m.o]);for(const e of (s.log||[]).slice(nl))e.cc=di}
   PI[di]=[...cur.values()].map(q=>({...q,sl:q.P.sl,tp:q.P.tp}));cur=null;SG[di]=[s.real+s.fl,s.open.size]}
  const P=new Map(),lv=B.map(()=>[]);
  for(const e of s.trace){const c0=e.c!=null?e.c:e.c2+1;if(e.k=='in')P.set(e.id,{c0,c1:B.length-1,tp:e.tp,sl:[[c0,e.sl]]});else if(e.k=='mv')P.get(e.id).sl.push([e.c,e.sl]);else if(e.k=='out'&&P.has(e.id))P.get(e.id).c1=e.c}
  for(const z of P.values())for(let c=z.c0;c<=z.c1;c++){let sl=null;for(const [u,v] of z.sl)if(u<=c)sl=v;lv[c].push([sl,z.tp])}
  /* Nến vàng theo định nghĩa (xem camb): PP6, PP7 theo lệnh; lưới: có điểm khớp ngoài giá mở và chuỗi mắc bị chạm khác nhau giữa hai thứ tự */
  const eq=(u,v)=>Math.abs(u-v)<=1e-9*Math.abs(u),inR=(v,b)=>v!=null&&v>=b.l&&v<=b.h,RVP=b=>b.c>=b.o?[b.o,b.h,b.l,b.c]:[b.o,b.l,b.h,b.c];
  const chuoi=(x0,P)=>{const q=[];let p0=x0;for(const p1 of P){if(p1>p0){for(let L=s.a+s.st*Math.ceil((p0-s.a)/s.st-1e-9);L<=p1*(1+1e-12);L+=s.st)if(L>p0*(1+1e-12))q.push('+'+Math.round((L-s.a)/s.st))}
    else if(p1<p0){for(let L=s.a+s.st*Math.floor((p0-s.a)/s.st+1e-9);L>=p1*(1-1e-12);L-=s.st)if(L<p0*(1-1e-12))q.push('-'+Math.round((L-s.a)/s.st))}p0=p1}return q.join()};
  /* Mức cắt lỗ / chốt lời trong nến: đọc ở cuối nến (cắt lỗ chỉ dời lúc sang nến mới) */
  let amb=0;const ambL=[];
  for(let c=0;c<B.length;c++){const b=B[c];let A=false;
   if(s.noLad){const pc=c?B[c-1].c:b.o;for(const q of PI[c]){const op=eq(q.e,b.o)||eq(q.e,pc);
     if(q.nw&&!op?inR(q.sl,b):q.tp!=null&&inR(q.sl,b)&&inR(q.tp,b))A=true}}
   else if(ev[c].length){const x0=c?B[c-1].c:s.a;A=chuoi(x0,PTS(b))!==chuoi(x0,RVP(b))}
   if(A){amb++;ambL.push(c)}}
  /* Sự thật: đảo riêng nến c (các nến khác giữ thứ tự giả định) thì sau nến c tổng lãi/lỗ hay số lệnh đang mở có khác không */
  const T=[];for(let c=0;c<B.length;c++){const r=M[k].make(q,B[0].o);r.B=B;for(let j=0;j<=c;j++){r.cb=j+1;for(const v of (j<c?PTS:RVP)(B[j]))if(Math.abs(v-r.x)>1e-12)r.feed(v)}
   const g=[r.real+r.fl,r.open.size];if(Math.abs(g[0]-SG[c][0])>1e-6*Math.max(1,Math.abs(SG[c][0]))||g[1]!==SG[c][1])T.push(c)}
  return{s,ev,lv,amb,ambL,T}};
 const r6=v=>v==null?null:+v.toPrecision(9),srt=a=>a.map(x=>x.map(r6)).sort((u,v)=>u[0]-v[0]||u[1]-v[1]),JS=a=>JSON.stringify(a);
 const dt=async()=>pg.evaluate(()=>{const D=cdat(),A=camb(D),N=D.B.length,css=getComputedStyle(document.documentElement);
  return{N,AL:[...A.A].flatMap((v,c)=>v?[c]:[]),ev:D.B.map((_,c)=>(A.E[c]||[]).map(m=>[m.x,m.o])),lv:D.B.map((_,c)=>S.cpos[c]?[...S.cpos[c].values()].map(q=>[q.sl,q.tp]):[]),ln:S.lines?D.B.map((_,c)=>S.lines(c)):null,
   inf:document.getElementById('c1Inf').textContent,amb:document.getElementById('c1Amb').hidden?null:document.getElementById('c1Amb').textContent,moi:!document.getElementById('c1New').hidden,
   cv:{e0:CV.e0,e1:CV.e1,cw:CV.cw,L:CV.L,yr:CV.yr},dn:css.getPropertyValue('--dn').trim(),up:css.getPropertyValue('--up').trim()}});
 /* Màu điểm ảnh ở tâm mỗi chấm (tính lại vị trí từ khoảng nến và thang giá của biểu đồ) phải là màu chấm mua / bán */
 const diemAnh=(pts)=>pg.evaluate(pts=>{const cv=document.getElementById('c1'),g=cv.getContext('2d'),r=cv.width/cv.clientWidth;
  return pts.map(([x,y])=>[...g.getImageData(Math.round(x*r),Math.round(y*r),1,1).data].slice(0,3))},pts);
 const hex=h=>{h=h.replace('#','');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))},gan=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=40);
 const BK=nen(41,700,100,T0,H4);
 for(const [k,p] of [['donch',{cost:0.1,risk:1,rr:3,side:'both'}],['crt',{tfz:'data',ema:20,cost:0.1,cond:'wick',b2w:1,pat:'both'}],['bothgrid',{mode:'pct',step:1,qty:1,max:15,cap:0}]]){
  await chay(k,p,BK);await pg.evaluate(()=>{const d=document.getElementById('d_ch');d.open=true;d.scrollIntoView()});await W(250);
  const q={...thuong(k),...p},R=banDo(k,q,BK);let U=await dt();const sai=[];
  if(!U.inf.includes(`Nến ${BK.length-(U.cv.e1-U.cv.e0)+1}–${BK.length} / ${BK.length}`)||U.moi)sai.push('khoảng nến: '+U.inf);
  /* Xem khoảng nến có nhiều điểm khớp nhất để kiểm điểm ảnh */
  {const w=U.cv.e1-U.cv.e0;let be=w,bn=-1;for(let e=w;e<=BK.length;e++){let n=0;for(let c=e-w;c<e;c++)n+=R.ev[c].length;if(n>bn){bn=n;be=e}}
   await pg.evaluate(e=>{CV.fol=false;CV.end=e;charts()},be);U=await dt()}
  if(U.N!==BK.length)sai.push('số nến '+U.N);
  const nEv=R.ev.reduce((a,e)=>a+e.length,0);let lEv=0;for(let c=0;c<BK.length;c++)if(JS(srt(U.ev[c]))!==JS(srt(R.ev[c]))&&lEv++<3)sai.push(`nến ${c+1}: chấm ${JS(U.ev[c])} · đúng ${JS(R.ev[c])}`);
  if(k!='bothgrid'){let l=0;for(let c=0;c<BK.length;c++)if(JS(srt(U.lv[c]))!==JS(srt(R.lv[c]))&&l++<3)sai.push(`nến ${c+1}: cắt lỗ/chốt lời ${JS(U.lv[c])} · đúng ${JS(R.lv[c])}`);
   if(!R.lv.some(a=>a.some(x=>x[1]!=null)))sai.push('bộ thử không có lệnh có chốt lời')}
  if(k=='donch'){const N=q.n;let l=0;for(let c=0;c<BK.length;c++){const w=c<N?[]:[Math.max(...BK.slice(c-N,c).map(b=>b.h)),Math.min(...BK.slice(c-N,c).map(b=>b.l))];if(JS(w.map(r6))!==JS(U.ln[c].map(r6))&&l++<3)sai.push(`nến ${c+1}: kênh ${JS(U.ln[c])} · đúng ${JS(w)}`)}}
  if(k=='crt'){const n=q.ema,E=[];let e=null,sm=0;BK.forEach((b,i)=>{if(e==null){sm+=b.c;if(i==n-1)e=sm/n}else e=b.c*2/(n+1)+e*(1-2/(n+1));E.push(e)});let l=0;
   for(let c=0;c<BK.length;c++){const w=c>=1&&E[c-1]!=null?[E[c-1]]:[];if(JS(w.map(r6))!==JS(U.ln[c].map(r6))&&l++<3)sai.push(`nến ${c+1}: EMA ${JS(U.ln[c])} · đúng ${JS(w)}`)}}
  const na=U.amb?vn(U.amb):0;if(na!==R.amb)sai.push(`nến vàng: app ${U.amb} · đúng ${R.amb}`);if(JS(U.AL)!==JS(R.ambL))sai.push(`nến vàng: app ${JS(U.AL.slice(0,8))} · đúng ${JS(R.ambL.slice(0,8))}`);
  const bat=R.T.filter(c=>R.ambL.includes(c)).length;if(bat<R.T.length)sai.push(`đảo riêng từng nến thì ${R.T.length} nến đổi lệnh mà nến vàng chỉ bắt ${bat}`);if(k!='bothgrid'&&R.amb>bat)sai.push(`${R.amb-bat} nến vàng mà đảo riêng nến đó không đổi lệnh`);
  /* Điểm ảnh ở tâm các chấm trong khoảng đang xem (bỏ chấm chồng lên chấm khác trong cùng nến) */
  const [lo,hi,T,Bt]=U.cv.yr,X=c=>U.cv.L+U.cv.cw*(c-U.cv.e0+.5),Y=v=>T+(Bt-T)*(1-(v-lo)/(hi-lo)),pts=[],mau=[];
  for(let c=U.cv.e0;c<U.cv.e1;c++)R.ev[c].forEach(([x,o],i)=>{if(R.ev[c].every(([z],j)=>j===i||Math.abs(Y(z)-Y(x))>8)){pts.push([X(c),Y(x)]);mau.push(o?hex(U.dn):hex(U.up))}})
  const px=await diemAnh(pts);let sp=0;px.forEach((v,i)=>{if(!gan(v,mau[i])&&sp++<2)sai.push(`chấm ở (${pts[i].map(Math.round)}): màu ${v} · đúng ${mau[i]}`)});
  if(pts.length<2)sai.push('khoảng đang xem chỉ có '+pts.length+' chấm');
  ok(`${k}: ${nEv} điểm khớp đúng nến, đúng giá${k!='bothgrid'?', cắt lỗ / chốt lời từng nến khớp nhật ký sự kiện':''}${k=='donch'?', kênh vào':k=='crt'?', EMA':''}; ${R.amb} nến vàng (đảo riêng từng nến: ${R.T.length} nến đổi lệnh, nến vàng bắt đủ${k=='bothgrid'?'':', không thừa'}); ${pts.length} chấm vẽ đúng chỗ`,!sai.length,sai.slice(0,4).join(' | '))}
 /* Kéo ngang xem nến cũ, chạm một nến có lệnh xem chi tiết, rồi về nến mới nhất */
 {const sai=[],cv=await pg.$('#c1');await pg.evaluate(()=>{CV.fol=true;CV.sel=-1;charts()});await cv.scrollIntoViewIfNeeded();const bx=await cv.boundingBox();
  await pg.mouse.move(bx.x+150,bx.y+100);await pg.mouse.down();await pg.mouse.move(bx.x+330,bx.y+100,{steps:6});await pg.mouse.up();await W(100);
  let U=await dt();if(!(U.cv.e1<U.N)||!U.moi)sai.push('kéo ngang không lùi về nến cũ: '+U.inf);if(!U.inf.includes(`Nến ${U.cv.e0+1}–${U.cv.e1} / ${U.N}`))sai.push('dòng khoảng nến: '+U.inf);
  const R=banDo('bothgrid',{...thuong('bothgrid'),mode:'pct',step:1,qty:1,max:15,cap:0},BK);let c=-1;for(let j=U.cv.e1-1;j>=U.cv.e0;j--)if(R.ev[j].length){c=j;break}
  if(c<0)sai.push('khoảng đang xem không có nến nào có lệnh');else{await pg.mouse.click(bx.x+U.cv.L+U.cv.cw*(c-U.cv.e0+.5),bx.y+100);await W(100);U=await dt();
   const nM=(U.inf.match(/Mua /g)||[]).length,nB=(U.inf.match(/Bán /g)||[]).length;
   if(!U.inf.startsWith('Nến '+(c+1)+' ·')||nM!==R.ev[c].filter(m=>m[1]).length||nB!==R.ev[c].filter(m=>!m[1]).length)sai.push(`chạm nến ${c+1}: ${U.inf}`)}
  if(await pg.$eval('#c1New',e=>!e.hidden))await pg.click('#c1New');else await pg.evaluate(()=>{CV.fol=true;charts()});await W(100);U=await dt();if(U.cv.e1!==U.N||U.moi)sai.push('“Nến mới nhất” không về cuối: '+U.inf);
  /* Chạm dòng nhật ký (dòng cũ nhất đang hiện, xa nến mới nhất): biểu đồ mở, nến của dòng đó được chọn và nằm trong khoảng đang xem */
  {await pg.evaluate(()=>{document.getElementById('d_ch').open=false;document.getElementById('d_log').open=true});const L=R.s.log.slice(-200).reverse();let j=L.length-1;while(j>0&&/^Bỏ/.test(L[j].t))j--;
   await pg.evaluate(j=>document.querySelectorAll('#log tr[data-k]')[j].click(),j);await W(400);U=await dt();const c=L[j].cc,op=await pg.$eval('#d_ch',e=>e.open),sel=await pg.evaluate(()=>CV.sel);
   const nM=(U.inf.match(/Mua |Bán /g)||[]).length;
   if(!op||sel!==c||!(U.cv.e0<=c&&c<U.cv.e1)||!U.inf.startsWith('Nến '+(c+1)+' ·')||nM!==R.ev[c].length||U.cv.e1-c<5)sai.push(`chạm dòng nhật ký nến ${c+1}: biểu đồ ${op?'mở':'đóng'}, chọn ${sel+1}, khoảng ${U.cv.e0+1}–${U.cv.e1} · ${U.inf.slice(0,60)}`)}
  /* Nút “Nến vàng trước / sau”: từ khoảng mới nhất lùi 3 nến vàng, tiến 1, rồi về nến vàng cuối thì ẩn nút “sau” */
  {const A=R.ambL,n=A.length,st=()=>pg.evaluate(()=>({sel:CV.sel,i:document.getElementById('c1AmbI').textContent,pv:!document.getElementById('c1Pv').hidden,nx:!document.getElementById('c1Nx').hidden,e0:CV.e0,e1:CV.e1})),
    bam=id=>pg.evaluate(id=>{const b=document.getElementById(id);if(b.hidden)return false;b.click();return true},id);
   await pg.evaluate(()=>{CV.fol=true;CV.sel=-1;charts()});if(n<4)sai.push('bộ thử chỉ có '+n+' nến vàng');
   const xet=(V,k,ten)=>{if(V.sel!==A[k]||V.i!==`${k+1} / ${n}`||!(V.e0<=V.sel&&V.sel<V.e1)||V.pv!==(k>0)||V.nx!==(k<n-1))sai.push(`${ten}: chọn ${V.sel+1} “${V.i}” trước ${V.pv} sau ${V.nx} · đúng ${A[k]+1} “${k+1} / ${n}”`)};
   for(let j=1;j<=3&&j<=n;j++){if(!await bam('c1Pv')){sai.push('không có nút Nến vàng trước');break}xet(await st(),n-j,'lùi '+j)}
   if(await bam('c1Nx'))xet(await st(),n-2,'tiến 1');else sai.push('không có nút Nến vàng sau');
   if(await bam('c1Nx'))xet(await st(),n-1,'tiến về cuối');else sai.push('không có nút Nến vàng sau (lần 2)')}
  /* Dòng “thứ tự giá ngược lại”: chạy độc lập cùng thông số với đường đi trong nến đảo (nến tăng O→H→L→C, nến giảm O→L→H→C), dừng khi về 0;
     có cả trường hợp tài khoản cháy (lưới bán, vốn 250) */
  {const nguoc=(k,q,B)=>{const s=M[k].make(q,B[0].o);s.B=B;let dead=0;for(let di=0;di<B.length&&!dead;di++){const b=B[di];s.cb=di+1;
     for(const v of b.c>=b.o?[b.o,b.h,b.l,b.c]:[b.o,b.l,b.h,b.c])if(Math.abs(v-s.x)>1e-12){s.feed(v);if(s.p.cap>0&&s.real+s.fl<=-s.p.cap){dead=di+1;break}}}return{t:s.real+s.fl,dead}};
   const BC=nen(31,300,100,T0,H4,0.006);
   /* Lưới bán, vốn nhỏ: cả hai thứ tự cháy · chỉ thứ tự ngược cháy · chỉ thứ tự hiện tại cháy */
   for(const [k,p,B] of [['donch',{cost:0.1,risk:1,rr:3,side:'both'},BK],['buyrb',{mode:'pct',step:1,qty:1,max:10,cap:3000},BK],['sellgrid',{mode:'pct',step:1,qty:3,max:0,cap:250},BC],
     ['sellgrid',{mode:'pct',step:1,qty:3,max:0,cap:200},nen(31,300,100,T0,H4)],['sellgrid',{mode:'pct',step:0.5,qty:3,max:0,cap:100},nen(1,300,100,T0,H4)]]){
    await chay(k,p,B);await pg.evaluate(()=>{document.getElementById('d_ch').open=true});await W(200);
    const q={...thuong(k),...p},G=nguoc(k,q,B),t=await pg.$eval('#c1Rev',e=>e.hidden?'':e.textContent),od=await pg.evaluate(()=>S.dead?S.dead.c:0),R0=lab(k,q,B),bad=x=>sai.push(`${k} ${JSON.stringify(p)} thứ tự ngược: ${t.slice(80,240)} · đúng ${x}`);
    if(G.dead&&od){if(!t.includes(`cháy ở nến ${G.dead} thay vì nến ${od}.`))bad(`cháy ở nến ${G.dead} thay vì ${od}`)}
    else if(G.dead){const m=t.match(/cháy ở nến (\d+); hiện tại tổng lãi\/lỗ ([^ ]+)\./);if(!m||+m[1]!==G.dead||Math.abs(vn(m[2])-(R0.s.real+R0.s.fl))>0.006)bad(`cháy ở nến ${G.dead}, hiện tại ${(R0.s.real+R0.s.fl).toFixed(2)}`)}
    else if(od){const m=t.match(/không cháy, tổng lãi\/lỗ ([^ ]+) sau (\d+) nến; hiện tại cháy ở nến (\d+)/);if(!m||Math.abs(vn(m[1])-G.t)>0.006||+m[2]!==B.length||+m[3]!==od)bad(`không cháy ${G.t.toFixed(2)} sau ${B.length} nến, gốc cháy ở ${od}`)}
    else{const m=t.match(/tổng lãi\/lỗ ([^ ]+) thay vì ([^ ]+)\./);if(!m||Math.abs(vn(m[1])-G.t)>0.006||Math.abs(vn(m[2])-(R0.s.real+R0.s.fl))>0.006)bad(G.t.toFixed(2))}
    if(k=='sellgrid'&&!(p.cap==250?G.dead&&od:p.cap==200?G.dead&&!od:!G.dead&&od))sai.push(`bộ thử ${JSON.stringify(p)} không ra đúng trường hợp cháy (${G.dead}, ${od})`)}}
  /* Bấm tay: mỗi bước giá là một nến */
  await moThietLap();await pg.selectOption('#method','buygrid');await pg.click('#srcSeg [data-s=tay]');await pg.fill('#p0','100');await pg.click('#reset');await W(100);
  for(const d of [1,1,-1,-1,-1])await pg.click(d>0?'#up':'#dn');await pg.evaluate(()=>{document.getElementById('d_ch').open=true});await W(150);U=await dt();
  if(U.N!==5||!U.inf.startsWith('Bước 1–5 / 5'))sai.push('bấm tay: '+U.N+' nến · '+U.inf);
  {await pg.evaluate(()=>{document.getElementById('d_log').open=true});const i=await pg.evaluate(()=>S.log[S.log.length-1].i);await pg.evaluate(()=>document.querySelector('#log tr[data-k]').click());await W(300);U=await dt();
   if(!U.inf.startsWith('Bước '+i+' ·'))sai.push('bấm tay, chạm dòng nhật ký bước '+i+': '+U.inf.slice(0,60))}
  ok('Kéo ngang lùi về nến cũ, chạm nến có lệnh hiện đúng các lần mua / bán, “Nến mới nhất ⏭” về cuối; chạm dòng nhật ký mở biểu đồ ở đúng nến; “Nến vàng trước / sau” đi đúng thứ tự, ghi đúng “k / n”, ẩn nút ở đầu/cuối; dòng “thứ tự giá ngược lại” khớp chạy độc lập (cả khi cháy); Bấm tay mỗi bước giá là một nến',!sai.length,sai.slice(0,4).join(' | '))}


 /* Đường đi trong nến từ nến H1 (nguồn Nến Binance, PP6): số khớp chạy độc lập với đường đi lấy từ nến H1, nến H4 thiếu nến H1 dùng giả định thường
    và được đếm; nguồn Tự nhập không có nút */
 {const sai=[],p={cost:0.1,risk:1,rr:2,side:'both',n:10,x:5};await chay('donch',p,BK);await pg.evaluate(()=>{document.getElementById('d_ch').open=true});await W(200);
  if(!await pg.$eval('#c1FineW',e=>e.hidden))sai.push('nguồn Tự nhập mà có nút tính theo nến nhỏ');
  await moThietLap();await pg.click('#srcSeg [data-s=bn]');await datP(p,thuong('donch'));
  await pg.evaluate(()=>{const S=(id,v)=>{const e=document.getElementById(id);if(![...(e.options||[{value:v}])].some(o=>o.value==v))e.insertAdjacentHTML('beforeend',`<option value="${v}">${v}</option>`);e.value=v;(e.onchange||(()=>{}))();e.dispatchEvent(new Event('change'))};
   S('b_sym','BTCUSDT');S('b_tf','4h');S('b_rg','n');S('b_n','1500')});
  await datSpd('0');await pg.click('#reset');await pg.waitForFunction(()=>!document.getElementById('res').hidden||document.getElementById('b_err').textContent,null,{timeout:15000});await W(300);
  await pg.evaluate(()=>{document.getElementById('d_ch').open=true});await W(200);const nut=await pg.$eval('#c1Fine',e=>e.closest('#c1FineW').hidden||e.hidden?'':e.textContent);
  if(nut!=='Tính theo đường đi từ nến H1')sai.push('nút: “'+nut+'”');else{await pg.click('#c1Fine');await pg.waitForFunction(()=>document.getElementById('c1Fine').hidden||/^Không/.test(document.getElementById('c1FineR').textContent),null,{timeout:15000})}
  const t=await pg.$eval('#c1FineR',e=>e.textContent),B=BN.slice(-1500),G=new Map();for(const x of BH1){const k=Math.floor(x.ms/H4)*H4;if(!G.has(k))G.set(k,[]);G.get(k).push(x)}
  const q={...thuong('donch'),...p},s=M.donch.make(q,B[0].o);s.B=B;let miss=0;
  for(let di=0;di<B.length;di++){const b=B[di],a=G.get(b.ms);let P;if(a)P=a.flatMap(PTS);else{miss++;P=PTS(b)}s.cb=di+1;for(const v of P)if(Math.abs(v-s.x)>1e-12)s.feed(v)}
  const R0=lab('donch',q,B),m=t.match(/lấy từ ([\d.]+) nến H1: tổng lãi\/lỗ ([^ ]+) thay vì ([^ ]+)\./);
  if(!m||vn(m[1])!==BH1.filter(x=>x.ms>=B[0].ms).length||Math.abs(vn(m[2])-(s.real+s.fl))>0.006||Math.abs(vn(m[3])-(R0.s.real+R0.s.fl))>0.006)sai.push(`${t.slice(0,140)} · đúng ${(s.real+s.fl).toFixed(2)} thay vì ${(R0.s.real+R0.s.fl).toFixed(2)}`);
  if(!t.includes(miss+' nến thiếu nến nhỏ'))sai.push(`không ghi ${miss} nến thiếu nến nhỏ: ${t.slice(-120)}`);
  if(Math.abs((s.real+s.fl)-(R0.s.real+R0.s.fl))<1)sai.push('bộ thử: nến H1 không làm đổi kết quả');
  /* Nến vàng đổi lệnh theo nến H1: chạy lại độc lập, riêng nến vàng đó đi theo nến H1, so lãi/lỗ và số lệnh mở sau nến đó với giả định thường */
  const YB=banDo('donch',q,B),fpB=c=>{const a=G.get(B[c].ms);return a&&(a.length>=4||c===B.length-1)?a.flatMap(PTS):null},Yc=YB.ambL.filter(c=>fpB(c)),SG=[];
  {const r=M.donch.make(q,B[0].o);r.B=B;B.forEach((b,c)=>{r.cb=c+1;for(const v of PTS(b))if(Math.abs(v-r.x)>1e-12)r.feed(v);SG.push([r.real+r.fl,r.open.size])})}
  const Yd=Yc.filter(c=>{const r=M.donch.make(q,B[0].o);r.B=B;for(let j=0;j<=c;j++){r.cb=j+1;for(const v of (j<c?PTS(B[j]):fpB(c)))if(Math.abs(v-r.x)>1e-12)r.feed(v)}
   return Math.abs(r.real+r.fl-SG[c][0])>1e-6*Math.max(1,Math.abs(SG[c][0]))||r.open.size!==SG[c][1]});
  if(!t.includes(` ${Yd.length} / ${Yc.length} nến vàng đổi lệnh khi riêng nến đó đi theo nến H1`))sai.push(`nến vàng đổi lệnh: ${t.slice(-140)} · đúng ${Yd.length} / ${Yc.length}`);
  if(!Yd.length||Yd.length===Yc.length)sai.push(`bộ thử: ${Yd.length} / ${Yc.length} nến vàng đổi lệnh (cần cả hai loại)`);
  for(const [c,kq] of [[Yd[0],'khác'],[Yc.find(c=>!Yd.includes(c)),'như']])if(c!=null){const inf=await pg.evaluate(c=>{cvGo(c);return document.getElementById('c1Inf').textContent},c);
   if(!inf.includes('Theo nến H1: lệnh '+kq+' giả định'))sai.push(`nến ${c+1}: ${inf.slice(-80)} · đúng “lệnh ${kq} giả định”`)}
  const YMS=Yc.length;
  ok(`Nguồn Nến Binance: “Tính theo đường đi từ nến H1” khớp chạy độc lập (${(R0.s.real+R0.s.fl).toFixed(0)} → ${(s.real+s.fl).toFixed(0)}), ghi ${miss} nến H4 thiếu nến H1; ${Yd.length} / ${YMS} nến vàng đổi lệnh khi riêng nến đó theo nến H1 khớp chạy độc lập, dòng chi tiết nến ghi đúng; nguồn Tự nhập không có nút`,!sai.length,sai.slice(0,3).join(' | '))}

 ok('Không lỗi JS',!E.length,E.join(' | '));await br.close();
 console.log(`\n${nOk} đạt · ${nBad} sai`);process.exit(nBad?1:0)})().catch(e=>{console.log('✗ LỖI: '+e.stack);process.exit(1)});
