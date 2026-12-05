// Thử chức năng Trading Lab bằng trình duyệt thật, không cần mạng (giá Binance, WebSocket và Telegram đều giả lập):
//  1. Gộp lệnh: hàm plan của sổ ảo đối chiếu với code mô phỏng của Lab (PP1 ↔ buygrid, PP4 ↔ buyrb, PP5 (khóa pp2) ↔ infinity)
//     trên nhiều đường giá ngẫu nhiên: hai bản viết riêng phải ra cùng lệnh mở, lãi đã chốt, số lần cắt/bán, tiền mặt.
//  2. Gộp lệnh qua giao diện: tạo sổ (trống giá = giá hiện tại), tính lệnh, xác nhận khớp, lãi theo sàn/sổ ảo,
//     bấm mắc trong bảng, hoàn tác, đối chiếu số lượng sàn; sổ PP5 mới báo mua phần ban đầu.
//  3. Robot: thêm nhắc Mức giá, Mắc lưới, Theo sổ, PP6 qua form (mã không có trên Binance, mã đã ngừng giao dịch thì từ chối); bật robot; đẩy giá giả qua WebSocket rồi xem
//     nhắc đúng lúc, đúng số (khối lượng PP6 tính lại độc lập), Telegram nhận tin, nhật ký lệnh PP6, nút “Mở sổ & tính lệnh”;
//     nhắc mức giá “nhắc mỗi lần chạm lại”: giá lắc quanh mức (trong 0,2%) không nhắc lại, ra xa hơn 0,2% rồi chạm lại mới nhắc.
//  4. Robot khi gián đoạn (đồng hồ giả của Playwright để tua thời gian): ẩn rồi mở lại app → nhắc bù giá đã chạm lúc ẩn, không nhắc trùng;
//     mất WebSocket vài phút rồi tự kết nối lại → nhắc bù phần giá bị lỡ (lúc mất mạng báo vàng “tự kết nối lại”, chưa từng có giá thì báo đỏ
//     khuyên mở bản trên GitHub Pages, cả tiếng Anh); Telegram báo lỗi rồi hết lỗi; nhắc lại lệnh theo sổ chưa xác nhận.
//  5. Dữ liệu trên máy: sao lưu (tải file) → xóa toàn bộ → khôi phục từ file → sổ, nhắc, nhật ký, cài đặt y nguyên; file không phải bản sao lưu
//     thì báo và không đổi gì; dữ liệu kiểu bản cũ (nhắc CRT đã bỏ, kịch bản theo số phương pháp cũ) mở được; mọi khóa lưu bị hỏng vẫn mở được app.
// Dùng: node thu_chuc_nang.js /đường/dẫn/index.html   (thoát mã 1 nếu có mục sai)
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');
const HTML=path.resolve(process.argv[2]||'index.html');
let nOk=0,nBad=0;
const ok=(ten,dk,ct)=>{if(dk)nOk++;else nBad++;console.log((dk?'✓ ':'✗ ')+ten+(dk||ct==null?'':' · '+ct))};
const vn=s=>parseFloat(String(s).replace(/\./g,'').replace(',','.').replace('−','-'));/* số viết kiểu vi-VN → số */
const gan=(a,b,e=1e-6)=>Math.abs(a-b)<=e*Math.max(1,Math.abs(b));

/* Giá giả lập của từng mã (đổi khi đẩy giá, để lần tải lại nến 1 phút không kéo giá về chỗ cũ) */
const PX={BTCUSDT:100,ETHUSDT:2000,SOLUSDT:100,OLDUSDT:50},OLD={OLDUSDT:400*864e5}/* mã đã ngừng giao dịch: Binance vẫn trả giá và nến cũ */,TG=[],SPIKE={};let TGFAIL=false,NETDOWN=false;/* NETDOWN: mạng đứt thật, cả tải giá Binance cũng lỗi */
const INT={'1m':6e4,'15m':9e5,'1h':36e5,'4h':144e5,'1d':864e5,'1w':6048e5};
async function binance(r){const u=new URL(r.request().url()),q=u.searchParams,s=q.get('symbol'),J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
 /* CORSUSDT: như data-api.binance.vision trả lỗi 400 không kèm header CORS → trình duyệt chỉ thấy lỗi mạng */
 if(u.pathname=='/api/v3/ping')return J({});if(s==='CORSUSDT')return r.abort('failed');
 if(s&&!(s in PX))return r.fulfill({status:400,contentType:'application/json',body:'{"code":-1121,"msg":"Invalid symbol."}'});
 if(u.pathname=='/api/v3/ticker/price')return J({symbol:s,price:String(PX[s])});
 if(u.pathname=='/api/v3/klines'){const ms=INT[q.get('interval')]||144e5;
  /* Nến 1 phút: không có startTime → 1 nến trước; có → từ startTime tới phút hiện tại (theo đồng hồ của trang), SPIKE[mã] = {t,h,l} (hoặc mảng) chèn nến đột biến */
  if(ms==6e4){const now=Math.floor(NOW()/6e4)*6e4,st=+q.get('startTime'),p=String(PX[s]),B=[],Z=[].concat(SPIKE[s]||[]);
   for(let t=st?Math.ceil(st/6e4)*6e4:now-6e4;t<=now&&B.length<1000;t+=6e4){const x=Z.find(z=>z.t==t);B.push([t,p,String(x&&x.h||PX[s]),String(x&&x.l||PX[s]),p,'1',t+6e4-1])}return J(B)}
  /* Nến đã đóng đi ngang: đỉnh 105, đáy 95, mở = đóng = 100 → kênh 95–105, ATR 20 = 10 */
  /* Theo đồng hồ của trang (đã tua) như nến 1 phút, không thì nến mới nhất trông như mã đã ngừng giao dịch */
  const op=(+q.get('endTime')||NOW()-(OLD[s]||0))+1,n=Math.min(+q.get('limit')||500,1000),B=[];
  for(let i=n;i>=1;i--){const t=Math.floor(op/ms)*ms-i*ms;B.push([t,'100','105','95','100','1',t+ms-1])}return J(B)}
 return r.abort()}

let NOW=()=>Date.now();
(async()=>{const br=await chromium.launch(),pg=await br.newPage({viewport:{width:390,height:800}});const errs=[];
 /* Đồng hồ giả: thời gian vẫn chạy tự nhiên, tua được bằng pg.clock.runFor */
 await pg.clock.install();
 pg.on('pageerror',e=>errs.push(e.message));
 /* WebSocket giả: robot nhận nến 1 phút do bài thử đẩy vào */
 /* __down = mạng giả bị đứt: kết nối mới báo lỗi rồi đóng. __hid = app đang ẩn (đổi rồi phát visibilitychange) */
 await pg.addInitScript(()=>{window.__ws=[];window.__down=false;window.__hid=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>__hid});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>__hid?'hidden':'visible'});
  class FW{constructor(u){this.url=u;this.readyState=0;__ws.push(this);setTimeout(()=>{if(this.readyState)return;if(__down){this.onerror&&this.onerror({});this.close();return}this.readyState=1;this.onopen&&this.onopen({})},5)}
   send(){}close(){if(this.readyState==3)return;this.readyState=3;setTimeout(()=>this.onclose&&this.onclose({}),0)}}
  FW.CONNECTING=0;FW.OPEN=1;FW.CLOSING=2;FW.CLOSED=3;window.WebSocket=FW;
  window.__push=(s,t,p)=>{const w=__ws.filter(x=>x.readyState==1&&x.onmessage&&x.url.includes(s.toLowerCase()+'@kline_1m')).pop();if(!w)return false;
   const v=String(p);w.onmessage({data:JSON.stringify({stream:s.toLowerCase()+'@kline_1m',data:{e:'kline',s,k:{t,o:v,h:v,l:v,c:v}}})});return true}});
 await pg.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.protocol==='file:')return r.continue();
  if(u.host.includes('binance'))return NETDOWN?r.abort():binance(r);
  if(u.host=='api.telegram.org'){TG.push(r.request().postData()||'');return TGFAIL?r.fulfill({status:401,contentType:'application/json',body:'{"ok":false,"description":"Unauthorized"}'}):r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"result":{"message_id":1}}'})}
  return r.abort()});
 await pg.goto('file://'+HTML);await pg.waitForTimeout(500);
 let pgNow=0;NOW=()=>pgNow||Date.now();const dongHo=async()=>{pgNow=await pg.evaluate(()=>Date.now());return pgNow};await dongHo();
 const $=s=>pg.locator(s),txt=s=>pg.locator(s).innerText(),W=ms=>pg.waitForTimeout(ms);

 /* ===== 1. Đối chiếu sổ ảo của Gộp lệnh với mô phỏng của Lab ===== */
 console.log('— Gộp lệnh: đối chiếu với mô phỏng của Lab');
 const doiChieu=await pg.evaluate(()=>{const G=window.tlGop,out=[];let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const CF=[['pp1','buygrid',{mode:'abs',step:1,qty:10,max:0,cap:0},100],['pp1','buygrid',{mode:'pct',step:1.5,qty:3,max:4,cap:0},37.3],
   ['pp4','buyrb',{mode:'abs',step:1,qty:10,max:0,cap:0},100],['pp4','buyrb',{mode:'pct',step:0.7,qty:2,max:3,cap:0},2.468],
   ['pp2','infinity',{mode:'abs',step:1,capital:10000,split:70},100],['pp2','infinity',{mode:'pct',step:2,capital:5000,split:40},55.5],
   ['pp2','infinity',{mode:'abs',step:1,capital:10000,split:95},100]/* tiền mặt chỉ 5%: cạn sau vài mắc, kiểm phần “hết tiền mặt chỉ mua phần còn đủ” */];
  for(const [m,lk,p,a] of CF){let sai=null,nAct=0;
   for(let w=0;w<40&&!sai;w++){const st=p.mode=='pct'?a*p.step/100:p.step,V=p.capital*p.split/100;
    const b={m,p,a,st,S:m=='pp2'?{x:a,real:0,cuts:0,lots:[],sold:[],cash:p.capital-V,qty:V/a}:{x:a,real:0,cuts:0,lots:[]}};
    const s=METHODS[lk].make(p,a);let k=0;
    for(let i=0;i<60&&!sai;i++){k+=Math.round((rnd()-0.5)*7);k=Math.max(-25,Math.min(25,k));const f=[0,0,0.3,-0.4,0.999][Math.floor(rnd()*5)],y=a+st*(k+f);if(!(y>0))continue;
     const r=G.plan(b,y);b.S=r.s;nAct+=r.acts.length;s.feed(y);
     const A=b.S.lots.map(l=>[l.k,l.e,l.q]).sort((u,v)=>u[0]-v[0]),L=[...s.open.entries()].map(([kk,o])=>[kk,o.e,o.q??p.qty]).sort((u,v)=>u[0]-v[0]),E=1e-9*Math.max(1,a);
     const dk=[A.length==L.length&&A.every((x,j)=>x[0]==L[j][0]&&Math.abs(x[1]-L[j][1])<E&&Math.abs(x[2]-L[j][2])<1e-9*Math.max(1,x[2])||'lệnh mở'),
      Math.abs(b.S.real-s.real)<1e-7*Math.max(1,Math.abs(s.real))||'lãi đã chốt',b.S.cuts==s.cyc||'số lần cắt/bán',
      m!='pp2'||Math.abs(b.S.cash-s.cash)<1e-7*p.capital&&Math.abs(b.S.qty-s.qty)<1e-9*Math.max(1,s.qty)||'tiền mặt / số lượng'].find(x=>x!==true);
     if(dk)sai=`${dk} lệch ở giá ${y} (đường thứ ${w+1}, bước ${i+1}): sổ ảo ${JSON.stringify(A)} · Lab ${JSON.stringify(L)} · lãi ${b.S.real} / ${s.real}`}}
   out.push({ten:`${G.name(m).split(':')[0]} ↔ Lab ${lk} (${p.mode=='pct'?p.step+'%':'bước '+p.step}${p.max?', tối đa '+p.max:''}${p.split?', '+p.split+'% sản phẩm':''}): 40 đường × 60 giá, ${nAct} hành động`,sai})}
  return out});
 for(const x of doiChieu)ok(x.ten,!x.sai,x.sai);

 /* ===== 2. Gộp lệnh qua giao diện ===== */
 console.log('— Gộp lệnh: giao diện');
 const mt=async()=>Object.fromEntries(await pg.$$eval('#g_mt>div',D=>D.map(d=>[d.querySelector('span').textContent,d.querySelector('b').textContent])));
 const tinh=async y=>{await $('#g_px').fill(String(y));await $('#g_calcB').click();await W(80);return txt('#g_todo')};
 const xacNhan=async(px)=>{if(px!=null)await $('#g_fp').fill(String(px));await $('#g_okB').click();await W(80)};
 await $('#tbGop').click();await $('#g_newB').click();await $('#g_nm').selectOption('pp1');
 /* Mã đã ngừng giao dịch: báo ngày ngừng và giá cuối, không dùng giá cũ làm giá khởi tạo; mã không có trên Binance (lỗi 400 bị chặn CORS) */
 await $('#g_nProd').fill('OLDUSDT');await W(900);
 ok('Gộp lệnh, mã đã ngừng giao dịch: báo ngày ngừng, không gợi ý giá cũ làm giá khởi tạo',/OLDUSDT đã ngừng giao dịch trên Binance từ \d\d\/\d\d\/\d{4} \(giá cuối /.test(await txt('#g_nPx'))&&!(await $('#g_nA').getAttribute('placeholder')),await txt('#g_nPx'));
 await $('#g_nProd').fill('CORSUSDT');await W(900);
 ok('Gộp lệnh, mã không có trên Binance mà lỗi 400 bị chặn CORS (như data-api.binance.vision): vẫn báo đúng “Không có mã”',/Không có mã CORSUSDT trên Binance/.test(await txt('#g_nPx')),await txt('#g_nPx'));
 await $('#g_nProd').fill('BTCUSDT');await W(900);
 ok('Mã Binance hiện giá hiện tại',/Giá hiện tại 100/.test(await txt('#g_nPx')),await txt('#g_nPx'));
 await $('#g_q_step').fill('1');await $('#g_q_qty').fill('10');await $('#g_mkB').click();await W(100);
 ok('Tạo sổ PP1, để trống giá khởi tạo = giá hiện tại 100',/BTCUSDT · PP1/.test(await txt('#g_bkInfo'))&&/Giá khởi tạo 100\b/.test(await txt('#g_bkInfo')),await txt('#g_bkInfo'));
 let t=await tinh(97);
 ok('Giá 100 → 97: mua 3 mắc, lệnh sàn MUA 30',/MUA 30\b/.test(t)&&(t.match(/: Mua /g)||[]).length==3,t);
 await xacNhan(97);let M=await mt();
 ok('Xác nhận khớp: số lượng thực tế 30, sổ ảo 30',vn(M['Số lượng thực tế (đã khớp)'])==30&&vn(M['Số lượng theo sổ ảo'])==30,JSON.stringify(M));
 t=await tinh(98);ok('Giá 97 → 98: chưa cắt được (tổng chưa dương), không có lệnh',/chưa chạm mắc lưới mới/.test(t),t);
 t=await tinh(96);ok('Giá → 96: MUA 10',/MUA 10\b/.test(t),t);await xacNhan(96);
 t=await tinh(98);ok('Giá 96 → 98: cắt lệnh 96 + 99, BÁN 20, lãi theo sổ 10',/BÁN 20\b/.test(t)&&/Cắt/.test(t)&&/lãi theo sổ 10\b/.test(t),t);
 await xacNhan(98.2);M=await mt();
 /* Giá vốn TB như sàn theo giá khớp thật: 30 khớp ở 97, 10 ở 96 → 3.870 ÷ 40 = 96,75; bán 20 ở 98,2 → lãi 20 × 1,45 = 29.
    Sổ ảo tính theo giá mắc: cắt 96 + 99 ở 98 → (98−96 + 98−99) × 10 = 10 */
 ok('Lãi theo sổ ảo 10 (giá mắc), theo sàn 29 (giá vốn TB 96,75, bán ở 98,2)',vn(M['Lãi đã chốt theo sổ ảo'])==10&&vn(M['Lãi đã chốt theo sàn'])==29&&vn(M['Giá vốn TB (như sàn)'])==96.75,JSON.stringify(M));
 const lad=await pg.$$eval('#g_lad .lr[data-y]',R=>R.map(r=>[+r.dataset.y,r.querySelector('em').textContent]));
 const up1=lad.find(x=>x[0]==99);ok('Bảng “Lệnh nên đặt sẵn”: mắc 99 ghi Mua 10',up1&&/Mua 10/.test(up1[1]),JSON.stringify(lad));
 await $('#g_lad .lr[data-y="99"]').click();await W(100);t=await txt('#g_todo');
 ok('Bấm mắc 99 trong bảng: điền giá và tính lệnh MUA 10',(await $('#g_px').inputValue())=='99'&&/MUA 10\b/.test(t),t);
 await xacNhan(99);M=await mt();const q1=vn(M['Số lượng thực tế (đã khớp)']);
await pg.evaluate(()=>document.querySelectorAll('details').forEach(d=>{if(d.contains(document.getElementById('g_undoB')))d.open=true}));
 await $('#g_undoB').click();await W(80);M=await mt();
 ok('Hoàn tác: số lượng thực tế 30 → về 20',q1==30&&vn(M['Số lượng thực tế (đã khớp)'])==20,q1+' → '+M['Số lượng thực tế (đã khớp)']);
 await pg.evaluate(()=>document.querySelectorAll('details').forEach(d=>{if(d.contains(document.getElementById('g_exQ')))d.open=true}));
 await $('#g_exQ').fill('20');await $('#g_chkB').click();ok('Đối chiếu sàn 20: báo Khớp',/Khớp/.test(await txt('#g_chk')),await txt('#g_chk'));
 await $('#g_exQ').fill('25');await $('#g_chkB').click();ok('Đối chiếu sàn 25: báo Lệch 5',/Lệch 5\b/.test(await txt('#g_chk')),await txt('#g_chk'));
 const bookBTC=await pg.evaluate(()=>Object.keys(tlGop.books())[0]);
 /* Sổ PP5: lúc tạo phải báo mua phần ban đầu V ÷ giá = 5.000 ÷ 100 = 50 */
 await $('#g_newB').click();await $('#g_nm').selectOption('pp2');await $('#g_nProd').fill('FPT');await $('#g_nA').fill('100');
 await $('#g_q_step').fill('1');await $('#g_q_capital').fill('10000');await $('#g_q_split').fill('50');await $('#g_nLot').evaluate(e=>e.closest('details').open=true);await $('#g_nLot').fill('0.0001');await $('#g_mkB').click();await W(100);
 t=await txt('#g_todo');ok('Sổ PP5 mới (vốn 10.000, 50%): báo mua phần ban đầu 50',/phần sản phẩm ban đầu/.test(t)&&/MUA 50\b/.test(t),t);
 await xacNhan(100);t=await tinh(99);
 ok('PP5 giá 100 → 99: mua 1 lô 5.000 × (1/99 − 1/100) = 0,50505…, làm tròn bước 0,0001 → MUA 0,5051',/MUA 0,5051\b/.test(t)&&/Mua 0,50505051/.test(t),t);
 await $('#g_bk').selectOption(bookBTC);await W(80);

 /* ===== 3. Robot nhắc lệnh ===== */
 console.log('— Robot nhắc lệnh (giá đẩy qua WebSocket giả)');
 PX.BTCUSDT=98;
 await $('#tbBot').click();await W(100);
 await pg.evaluate(()=>{const d=document.getElementById('r_addD');d.open=true;
  const s=(id,v)=>{const e=document.getElementById(id);if(e.type=='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('change'))};s('r_tk','123:ABC');s('r_chat','42');s('r_tgOn',true)});
 const them=async(loai,o)=>{await $(`#r_typS [data-t=${loai}]`).click();for(const [id,v] of Object.entries(o)){const e=$('#r_'+id);if(await e.evaluate(x=>x.tagName)=='SELECT')await e.selectOption(v);else await e.fill(v)}
  await $('#r_add').click();await pg.waitForFunction(()=>!document.getElementById('r_add').disabled&&document.getElementById('r_err1').textContent);return txt('#r_err1')};
 t=await them('px',{sym:'NOPEUSDT',x:'5'});ok('Mã không có trên Binance: báo không tìm thấy',/Không tìm thấy mã NOPEUSDT/.test(t),t);
 t=await them('px',{sym:'CORSUSDT',x:'5'});ok('Mã không có trên Binance, lỗi 400 bị chặn CORS (như data-api.binance.vision): vẫn báo không tìm thấy, không báo mất mạng',/Không tìm thấy mã CORSUSDT/.test(t),t);
 await $('#r_sym').fill('OLDUSDT');await W(900);
 ok('Ô mã sản phẩm: mã đã ngừng giao dịch ghi ngày ngừng và giá cuối, không ghi “Giá hiện tại”',/OLDUSDT đã ngừng giao dịch trên Binance từ \d\d\/\d\d\/\d{4} \(giá cuối /.test(await txt('#r_symPx')),await txt('#r_symPx'));
 {const nR=async()=>{await pg.waitForTimeout(400);return pg.evaluate(()=>(JSON.parse(localStorage.getItem('tl_bot')||'{}').rules||[]).length)},n0=await nR();t=await them('px',{sym:'OLDUSDT',x:'60'});const n1=await nR();
  ok('Mã đã ngừng giao dịch (Binance vẫn trả giá cũ): không thêm nhắc, báo ngày ngừng',/OLDUSDT đã ngừng giao dịch trên Binance từ \d\d\/\d\d\/\d{4}/.test(t)&&n1==n0,t+' · số nhắc '+n0+' → '+n1)}
 t=await them('px',{sym:'BTCUSDT',x:'105',dir:'0',rp:'0'});ok('Mức giá 105 (giá 98): tự nhận chiều “lên tới”',/lên tới 105/.test(t),t);
 t=await them('grid',{sym:'ETHUSDT',a:'',st:'1'});ok('Mắc lưới trống giá = giá hiện tại 2.000',/quanh giá 2\.000/.test(t),t);
 t=await them('book',{bk:bookBTC,sym:'BTCUSDT'});ok('Theo sổ BTCUSDT · PP1',/Đã thêm/.test(t),t);
 await $('#r_typS [data-t=don]').click();await $('#r_dpD').evaluate(d=>d.open=true);
 const D=await pg.evaluate(()=>({n:+r_dn.value,x:+r_dx.value,atr:+r_da.value,rr:+r_dr.value}));
 t=await them('don',{sym:'SOLUSDT',tf:'4h'});ok(`PP6 SOLUSDT H4 (kênh ${D.n}/${D.x}, ${D.atr} ATR, chốt ${D.rr}R)`,/Đã thêm/.test(t),t);
 await pg.evaluate(()=>{for(const [k,v] of [['r_cap',1000],['r_rk',1],['r_rmax',4]]){const e=document.getElementById(k);e.value=v;e.dispatchEvent(new Event('change'))}});
 await $('#r_on').click();
 await pg.waitForFunction(()=>__ws.some(w=>w.readyState==1&&['btcusdt','ethusdt','solusdt'].every(s=>w.url.includes(s+'@kline_1m'))),null,{timeout:5000}).catch(()=>{});
 await W(300);
 /* Nhắc mới: các dòng đứng trước “mốc” (dòng mới nhất lúc ghi mốc). Không đếm theo độ dài nhật ký: app chỉ giữ 100 dòng,
    nhật ký đầy thì có nhắc mới mà độ dài không đổi (bài thử từng trượt ngẫu nhiên vì vậy) */
 const nLog=()=>pg.evaluate(()=>{const L=JSON.parse(localStorage.getItem('tl_bot')).log;return L.length?JSON.stringify(L[0]):''});
 const moi=m=>pg.evaluate(m=>{const L=JSON.parse(localStorage.getItem('tl_bot')).log,i=m?L.findIndex(e=>JSON.stringify(e)===m):-1;return(i<0?L:L.slice(0,i)).map(e=>e.title+'\n'+e.body)},m);
 let T0=Math.floor(pgNow/6e4)*6e4+6e4;
 /* Chờ app lưu: Robot gộp các lần lưu, ghi localStorage sau 300 ms theo đồng hồ của trang (đồng hồ giả). Đợi bằng thời gian thật
    không chắc đủ (máy bận thì bộ hẹn giờ chạy trễ, bài thử từng đọc phải dữ liệu cũ và báo sai ngẫu nhiên): tua đồng hồ giả qua mốc đó */
 const luu=async()=>{await W(50);await pg.clock.runFor(1000);await W(100)};
 /* Đợi theo điều kiện (tối đa ms), ví dụ tin Telegram gửi đi bất đồng bộ */
 const doi=async(f,ms=3000)=>{for(let t=0;t<ms;t+=50){if(await f())return true;await W(50)}return !!(await f())};
 const day=async(s,p)=>{PX[s]=p;T0+=6e4;await dongHo();const r=await pg.evaluate(([s,t,p])=>__push(s,t,p),[s,T0,p]);await luu();return r};
 ok('Robot bật: kết nối giá (WebSocket giả) gồm 3 mã',await day('BTCUSDT',98),'không có WebSocket nào đang mở');
 const L0=await nLog();
 await day('BTCUSDT',98.5);await day('ETHUSDT',1990);await day('SOLUSDT',101);
 {const v=await moi(L0);ok('Giá đi trong vùng chưa chạm mức nào: không nhắc',!v.length,v.join(' | '))}
 let n=await nLog();await day('BTCUSDT',99);let G=await moi(n);
 ok('Theo sổ: giá lên 99 → nhắc “BTCUSDT · PP1: MUA 10”',/BTCUSDT · PP1: MUA 10\b/.test(G[0])&&/lên chạm mắc -1/.test(G[0]),G[0]);
 await pg.waitForSelector('#botTo',{timeout:2000}).catch(()=>{});
 if(await $('#botTo').count()){await $('#botTo').click();await W(200);t=await txt('#g_todo');ok('Nút “Mở sổ & tính lệnh”: Gộp lệnh ra cùng lệnh MUA 10',/MUA 10\b/.test(t),t);await $('#tbBot').click();await W(100)}
 else ok('Nút “Mở sổ & tính lệnh” trong khung nhắc',false,'không thấy nút');
 n=await nLog();await day('BTCUSDT',104.9);G=await moi(n);
 ok('Mức giá: 104,9 chưa tới 105, không nhắc mức giá',!G.some(x=>/lên tới 105/.test(x)),G.join(' | '));
 n=await nLog();await day('BTCUSDT',105.2);const gp=await moi(n);
 ok('Mức giá: 105,2 → nhắc “BTCUSDT lên tới 105”, nhắc tự tắt',gp.some(x=>/BTCUSDT lên tới 105\b/.test(x)&&/tự tắt/.test(x)),gp.join(' | '));
 ok('Nhắc đã tắt thì không nhắc lại',await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')).rules.find(r=>r.t=='px'&&r.sym=='BTCUSDT').on===false));
 /* Nhắc mỗi lần chạm lại (mức 110, giá 105,2): chạm → nhắc; lắc quanh mức (109,95 cao hơn 110 × 0,998 = 109,78) → không nhắc lại;
    xuống 109,5 (ra xa hơn 0,2%) rồi lên lại 110,05 → nhắc lần hai. Thiếu vùng 0,2% thì giá lắc quanh mức sẽ nhắc liên tục */
 {t=await them('px',{sym:'BTCUSDT',x:'110',dir:'0',rp:'1'});const sai=[],c=async(p,can,ten)=>{const m=await nLog();await day('BTCUSDT',p);const v=(await moi(m)).filter(x=>/BTCUSDT lên tới 110\b/.test(x)).length;if(v!==can)sai.push(`${ten} (${p}): ${v} nhắc, đúng ${can}`)};
  if(!/lên tới 110/.test(t))sai.push('thêm nhắc: '+t);
  await c(109,0,'chưa tới');await c(110.1,1,'chạm mức');await c(109.95,0,'lắc xuống trong 0,2%');await c(110.3,0,'lên lại khi chưa ra xa');
  await c(109.5,0,'ra xa hơn 0,2%');await c(110.05,1,'chạm lại sau khi ra xa');
  const r=await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')).rules.find(r=>r.t=='px'&&r.sym=='BTCUSDT'&&r.x==110));if(!r||!r.on)sai.push('nhắc lặp lại bị tắt');
  /* Chiều xuống (mức 100, giá 110,05): 99,9 nhắc; 100,1 (dưới 100 × 1,002 = 100,2) không; 100,5 ra xa; 99,95 nhắc lần hai */
  t=await them('px',{sym:'BTCUSDT',x:'100',dir:'0',rp:'1'});if(!/xuống tới 100\b/.test(t))sai.push('thêm nhắc xuống: '+t);
  const d=async(p,can,ten)=>{const m=await nLog();await day('BTCUSDT',p);const v=(await moi(m)).filter(x=>/BTCUSDT xuống tới 100\b/.test(x)).length;if(v!==can)sai.push(`xuống · ${ten} (${p}): ${v} nhắc, đúng ${can}`)};
  await d(101,0,'chưa tới');await d(99.9,1,'chạm mức');await d(100.1,0,'lắc lên trong 0,2%');await d(99.5,0,'xuống tiếp khi chưa ra xa');await d(100.5,0,'ra xa hơn 0,2%');await d(99.95,1,'chạm lại sau khi ra xa');
  ok('Mức giá “nhắc mỗi lần chạm lại” (lên tới và xuống tới): lắc quanh mức trong 0,2% không nhắc lại, ra xa hơn 0,2% rồi chạm lại mới nhắc, nhắc vẫn bật',!sai.length,sai.join(' | '))}
 n=await nLog();await day('ETHUSDT',1979);G=await moi(n);
 ok('Mắc lưới: 2.000 → 1.979 nhắc “xuống chạm mắc lưới -1”',/ETHUSDT xuống chạm mắc lưới -1\b/.test(G[0]),G[0]);
 n=await nLog();await day('ETHUSDT',1985);G=await moi(n);ok('Mắc lưới: 1.985 nằm giữa hai mắc, không nhắc',!G.length,G.join(' | '));
 n=await nLog();await day('ETHUSDT',2021);G=await moi(n);
 ok('Mắc lưới: lên 2.021 nhắc chạm mắc 0 và 1',/lên chạm mắc lưới 1\b/.test(G[0])&&/chạm mắc 0 /.test(G[0])&&/chạm mắc 1 /.test(G[0]),G[0]);
 /* PP6: kênh 95–105, ATR 10. Giá đi từ 104 lên 106 qua đỉnh kênh → Robot tính lệnh từ đúng đỉnh kênh 105 (lệnh chờ, như Lab); cắt lỗ, chốt lời, khối lượng tính lại độc lập */
 n=await nLog();await day('SOLUSDT',104);G=await moi(n);ok('PP6: 104 chưa phá đỉnh kênh 105, không nhắc',!G.length,G.join(' | '));
 n=await nLog();await day('SOLUSDT',106);G=await moi(n);
 const sl=D.atr>0?105-D.atr*10:95,rk=105-sl,tp=D.rr>0?105+D.rr*rk:null,q=Math.min(1000*0.01/rk,1000/105);
 const m1=/Cắt lỗ ([\d.,]+)/.exec(G[0]),m2=/chốt lời ([\d.,]+)/.exec(G[0]),m3=/\): ([\d.,]+) sản phẩm/.exec(G[0]);
 ok('PP6: 104 → 106 phá đỉnh → nhắc MUA, tính lệnh từ giá vào 105 (đỉnh kênh)',/SOLUSDT H4: PP6 → MUA/.test(G[0])&&/Robot tính lệnh từ giá vào 105 /.test(G[0]),G[0]);
 ok(`PP6: cắt lỗ ${sl}, chốt lời ${tp}, khối lượng ${q.toFixed(6)} (vốn 1.000, rủi ro 1%)`,m1&&gan(vn(m1[1]),sl,1e-4)&&(tp==null||m2&&gan(vn(m2[1]),tp,1e-4))&&m3&&gan(vn(m3[1]),q,1e-5),G[0]);
 ok('PP6: Telegram nhận tin mua',await doi(()=>TG.some(x=>decodeURIComponent(x.replace(/\+/g,' ')).includes('PP6 → MUA'))),TG.length+' tin');
 ok('PP6: nhật ký lệnh ghi lệnh đang mở, thẻ Rủi ro PP6 đang mở hiện',/SOLUSDT H4 · MUA · đang mở/.test(await txt('#r_j'))&&!(await $('#r_rkC').isHidden()));
 n=await nLog();await day('SOLUSDT',sl-0.5);G=await moi(n);
 ok('PP6: thủng cắt lỗ → nhắc THOÁT, kết quả -1R',/THOÁT lệnh MUA · cắt lỗ/.test(G[0])&&/-1R/.test(G[0]),G[0]);
 ok('PP6: nhật ký lệnh chuyển “đã đóng”, -1R theo tín hiệu',/đã đóng/.test(await txt('#r_j'))&&/-1R/.test(await txt('#r_j')));
 /* Ô “Kiểu lệnh vào” của nhật ký: lưu vào lệnh và nhớ (C.jot) để lệnh PP6 sau lấy sẵn (kiểm ở phần nhắc bù PP6 bên dưới) */
 await pg.selectOption('#r_j [data-j] select[data-f=ot] >> nth=0','mkt');await luu();
 {const c=await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')));
  ok('Nhật ký PP6: chọn “Lệnh thị trường” ở ô Kiểu lệnh vào thì lưu vào lệnh đó và nhớ cho lệnh sau',c.jr[0].ot=='mkt'&&c.jot=='mkt',JSON.stringify({ot:c.jr[0].ot,jot:c.jot}))}
 n=await nLog();await day('SOLUSDT',106.5);G=await moi(n);
 ok('PP6: vừa thoát trong cùng nến H4, giá lại vượt đỉnh kênh: không vào lại (mỗi chiều vào tối đa một lần mỗi nến, như Lab)',!G.length,G.join(' | '));

 await day('SOLUSDT',100);/* đưa SOL về giữa kênh để các phần sau không vào lệnh PP6 */

 /* ===== 4. Robot khi gián đoạn ===== */
 console.log('— Robot khi gián đoạn (tua đồng hồ)');
 const an=async h=>{await pg.evaluate(h=>{__hid=h;document.dispatchEvent(new Event('visibilitychange'))},h);await W(50)};
 const tua=async ms=>{await pg.clock.runFor(ms);await dongHo()};
 const wsMo=()=>pg.waitForFunction(()=>__ws.some(w=>w.readyState==1&&w.url.includes('ethusdt@kline_1m')),null,{timeout:5000}).then(()=>true,()=>false);
 /* Tắt nhắc lại theo sổ trong lúc tua, để chỉ thấy nhắc của phần đang thử */
 await pg.evaluate(()=>{const e=document.getElementById('r_rep');e.value='0';e.dispatchEvent(new Event('change'))});
 t=await them('px',{sym:'ETHUSDT',x:'2050',dir:'0',rp:'1'});ok('Thêm nhắc ETHUSDT lên tới 2.050 (giữ lại)',/lên tới 2\.050/.test(t),t);
 n=await nLog();await an(true);
 ok('Ẩn app: robot tạm dừng',/tạm dừng/.test(await txt('#r_statT')),await txt('#r_statT'));
 await tua(T0-pgNow+6*6e4);/* tua qua các nến đã đẩy, thêm 6 phút */
 SPIKE.ETHUSDT={t:Math.floor(pgNow/6e4)*6e4-3*6e4,h:2060};
 await an(false);await wsMo();await luu();let G2=await moi(n);
 ok('Mở lại app: nhắc bù giá đã lên 2.060 lúc ẩn (“Nhắc bù · ETHUSDT lên tới 2.050”)',G2.some(x=>/^Nhắc bù · ETHUSDT lên tới 2\.050/.test(x)),G2.join(' | ')||'không có nhắc nào');
 n=await nLog();await an(true);await tua(2e4);await an(false);await wsMo();await luu();G2=await moi(n);
 ok('Ẩn rồi mở lại lần nữa: không nhắc trùng giá đã nhắc',!G2.some(x=>/2\.050/.test(x)),G2.join(' | '));
 T0=Math.floor(pgNow/6e4)*6e4;
 /* Mất WebSocket vài phút (mạng đứt nhưng máy không báo mất mạng), giá chạm mức trong lúc đó */
 t=await them('px',{sym:'ETHUSDT',x:'1950',dir:'0',rp:'0'});ok('Thêm nhắc ETHUSDT xuống tới 1.950',/xuống tới 1\.950/.test(t),t);
 n=await nLog();
 await pg.evaluate(()=>{__down=true;const w=__ws.filter(x=>x.readyState==1).pop();w.close()});await W(50);
 ok('Mất WebSocket: robot báo đang kết nối lại',/kết nối lại/.test(await txt('#r_statT')),await txt('#r_statT'));
 NETDOWN=true;await tua(3*6e4);await W(300);
 ok('Mất mạng (đã có giá trước đó): báo màu vàng “tự kết nối lại và nhắc bù”, không nhắc chuyện bản lưu claude.ai',/Mất kết nối mạng\. Robot tự kết nối lại/.test(await txt('#r_statT'))&&!/claude\.ai/.test(await txt('#r_statT'))&&/warn/.test(await $('#r_dot').getAttribute('class')),await txt('#r_statT')+' · '+await $('#r_dot').getAttribute('class'));
 NETDOWN=false;SPIKE.ETHUSDT={t:Math.floor(pgNow/6e4)*6e4-2*6e4,l:1940};
 await pg.evaluate(()=>{__down=false});await tua(35e3);await wsMo();await luu();G2=await moi(n);
 ok('Có mạng lại: dòng trạng thái hết báo mất mạng',!/Mất kết nối mạng/.test(await txt('#r_statT')),await txt('#r_statT'));
 ok('Kết nối lại sau 3–4 phút: nhắc bù giá đã xuống 1.940 lúc mất kết nối',G2.some(x=>/ETHUSDT xuống tới 1\.950/.test(x)),G2.join(' | ')||'không có nhắc nào');
 ok('Nhắc trong lúc mất kết nối ghi rõ “Nhắc bù”',G2.some(x=>/^Nhắc bù · ETHUSDT xuống tới 1\.950/.test(x)),G2.join(' | '));
 T0=Math.floor(pgNow/6e4)*6e4;
  /* PP6 qua ranh giới nến H4 (kênh giả lập 95–105, ATR 10). Giống tình huống “chốt lời xong vào lại ngay rồi cắt lỗ” của nến thật:
    (a) theo dõi liên tục: giá đầu tiên của nến mới đã vượt đỉnh kênh thì phải nhắc MUA (kênh của nến mới tải xong mới xét, không bỏ giá đó);
    (b) nhắc bù khi mở lại app, ẩn qua ba ranh giới nến H4 (lệnh vào 105 ở nến k): nến k+1 mở thì dời cắt lỗ theo kênh thoát (lên 95), cuối nến k+1 một nến 1 phút
        từ 100 lên quá chốt lời rồi về 100 → chốt lời, vào lại ngay ở giá chốt lời (giá vẫn trên đỉnh kênh, như Lab từ 12/2026) rồi thủng cắt lỗ của lệnh mới;
        nến k+2 một nến 1 phút lên 106 → MUA ở đỉnh kênh 105; nến k+3 mở dời cắt lỗ lên 95, rồi một nến 1 phút xuống 94 (thoát theo kênh ở 95) rồi lên quá đỉnh kênh
        (vào MUA) → 8 nhắc bù đúng thứ tự (kênh tính riêng từng nến), cuối cùng còn lệnh MUA vào 105 */
 {const H4=144e5,R0=D.atr*10,sang=async(ph=1)=>{await tua(Math.floor(pgNow/H4)*H4+H4+ph*6e4-pgNow);T0=Math.floor(pgNow/6e4)*6e4},
   dayN=async(s,p)=>{const r=await day(s,p);await tua(3000);await luu();return r},
   mua=e=>`SOLUSDT H4: PP6 → MUA`,tp1=105+D.rr*R0,ra=w=>`SOLUSDT H4: THOÁT lệnh MUA · ${w}`,co=(G,x)=>G.some(g=>g.split("\n")[0].includes(x));
  await sang();n=await nLog();await dayN('SOLUSDT',100);await dayN('SOLUSDT',106);let G=await moi(n);const vao=co(G,mua());
  /* Lúc ẩn, giá nến 1 phút giả lập đi ngang ở 100 (giữa kênh), chỉ hai nến đột biến */
  n=await nLog();PX.SOLUSDT=100;await an(true);const Bd=Math.floor(pgNow/H4)*H4+H4;
  SPIKE.SOLUSDT=[{t:Bd+H4-5*6e4,h:tp1+1},{t:Bd+H4+6e4,h:106},{t:Bd+2*H4+2*6e4,h:106,l:94}];await tua(Bd+2*H4+10*6e4-pgNow);
  await an(false);await wsMo();await tua(3000);await luu();await tua(3000);await luu();G=await moi(n);
  const K=G.map(g=>g.split('\n')[0]).filter(g=>/SOLUSDT H4/.test(g)).reverse(),mong=['Nhắc bù · SOLUSDT H4: dời cắt lỗ lên 95','Nhắc bù · '+ra('chốt lời'),'Nhắc bù · '+mua(),'Nhắc bù · '+ra('cắt lỗ'),'Nhắc bù · '+mua(),'Nhắc bù · SOLUSDT H4: dời cắt lỗ lên 95','Nhắc bù · '+ra('thoát theo kênh'),'Nhắc bù · '+mua()];
  ok('PP6 nhắc bù qua ba ranh giới nến H4: dời cắt lỗ lúc nến k+1 mở → cuối nến k+1 chốt lời, vào lại ngay ở giá chốt lời rồi cắt lỗ (cùng nến 1 phút) → nến k+2 vào MUA → nến k+3 mở dời cắt lỗ → xuống 94 thoát theo kênh → lên quá đỉnh kênh vào MUA (cùng nến 1 phút): đủ nhắc, đúng thứ tự',
   vao&&K.length==8&&K.every((g,i)=>g.startsWith(mong[i])),(vao?'':'không vào lệnh trước khi ẩn · ')+(K.join(' / ')||'không có nhắc PP6 nào'));
  {const tt=await txt('#botT'),ld=await pg.evaluate(()=>[...document.querySelectorAll('#botT div')].map(d=>d.innerText));
   const pm=`PP6 SOLUSDT · H4: Đang theo dõi lệnh MUA vào 105 · cắt lỗ ${String(105-R0).replace('.',',')} · chốt lời ${String(tp1).replace('.',',')}`;
   ok(`Khung nhắc tóm tắt đợt nhắc bù: 8 nhắc theo thứ tự thời gian, rồi lệnh PP6 lúc này “${pm}”`,
    /Nhắc bù: 8 nhắc trong lúc robot tạm dừng/.test(tt)&&/dời cắt lỗ[^]*chốt lời[^]*PP6 → MUA[^]*cắt lỗ[^]*PP6 → MUA[^]*dời cắt lỗ[^]*thoát theo kênh[^]*PP6 → MUA/.test(ld[0]||'')&&tt.includes(pm),tt.replace(/\n/g,' ⏎ '))}
  {const J=(await pg.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')))).jr.filter(j=>j.sym=='SOLUSDT');
   ok('Nhật ký PP6: lệnh mới (nhắc bù) lấy sẵn kiểu lệnh vào đã chọn lần trước (Lệnh thị trường)',J.length>=4&&J.every(j=>j.ot=='mkt'),JSON.stringify(J.map(j=>j.ot)))}
  SPIKE.SOLUSDT=null;T0=Math.floor(pgNow/6e4)*6e4;await dayN('SOLUSDT',105-R0-1);await dayN('SOLUSDT',100);
  await sang();n=await nLog();await dayN('SOLUSDT',100);await dayN('SOLUSDT',106);G=await moi(n);
  n=await nLog();await dayN('SOLUSDT',tp1+1);const Ga=await moi(n);
  n=await nLog();await dayN('SOLUSDT',tp1+1);const Gb=await moi(n);
  await sang();n=await nLog();await dayN('SOLUSDT',tp1+1);const Gc=await moi(n);
  n=await nLog();await dayN('SOLUSDT',tp1+1-R0-1);const Gd=await moi(n);
  ok('PP6 theo dõi liên tục: 100 → 106 mua (vào ở đỉnh kênh 105) → chốt lời (đã vào một lần trong nến này nên không vào lại ở giá chốt lời) → cùng nến không vào lại → giá đầu tiên của nến mới trên đỉnh kênh: nhắc MUA ngay ở giá đó → thủng cắt lỗ: nhắc THOÁT',
   co(G,mua())&&co(Ga,ra('chốt lời'))&&!Gb.length&&co(Gc,mua())&&co(Gd,ra('cắt lỗ')),[G,Ga,Gb,Gc,Gd].map(x=>x.map(y=>y.split('\n')[0]).join(' / ')||'–').join(' | '));
  SPIKE.SOLUSDT=null;await dayN('SOLUSDT',100);T0=Math.floor(pgNow/6e4)*6e4}
 /* Mắc lưới và Theo sổ khi ẩn app 20 giờ (1.200 nến 1 phút, Binance trả tối đa 1.000 nến mỗi lần tải):
    lưới ETHUSDT (mắc 0 = 2.000, cách 20), giá nền 2.010; phút 60 thủng 1.950, phút 600 vượt 2.070, phút 1.150 xuống 1.990 → đủ 11 lần chạm mắc, đúng thứ tự
    (phút 60 nằm ngoài 1.000 phút cuối, phút 1.150 ngoài 1.000 phút đầu: tải một lần là sót); sổ BTCUSDT: phút 300 lên quá mọi giá đã nhắc, phút 900 xuống dưới mắc có lệnh
    → nhắc lên trước, nhắc xuống sau (nhắc mới nhất phải đúng chiều giá đang ở). Ẩn rồi mở lại lần nữa: không nhắc trùng.
    Giá lắc qua lại giữa hai mắc của sổ (sổ chưa xác nhận): kế hoạch đã nhắc thì không nhắc lại */
 {const MN=6e4,luoi=G=>G.filter(g=>/^(Nhắc bù · )?ETHUSDT (lên|xuống) chạm mắc lưới/.test(g)),
   so=G=>G.filter(g=>/^(Nhắc bù · )?BTCUSDT · PP1:/.test(g)),dayN=async(s,p)=>{const r=await day(s,p);await tua(3000);await luu();return r};
  const S=await pg.evaluate(id=>{const G=tlGop,b=G.books()[id],k0=Math.floor((b.S.x-b.a)/b.st+1e-9),co=y=>{try{return G.plan(b,y).acts.length>0}catch(e){return false}};
   let up=null,dn=null;for(let i=1;i<=40&&up==null;i++){const y=b.a+(k0+i)*b.st;if(co(y))up=y}
   for(let i=0;i<=40&&dn==null;i++){const y=b.a+(k0-i)*b.st;if(y<b.S.x-1e-9&&co(y))dn=y}return{a:b.a,st:b.st,x:b.S.x,up,dn}},bookBTC);
  const P0=(S.up+S.dn)/2,lo=S.dn-3.3*S.st;
  const H4=144e5,sl0=105-D.atr*10,sl1=Math.max(sl0,95),tp=D.rr>0?105+D.rr*(105-sl0):null;
  await tua(Math.floor(pgNow/H4)*H4+H4+MN-pgNow);T0=Math.floor(pgNow/MN)*MN;await dayN('SOLUSDT',100);await dayN('SOLUSDT',106);
  await dayN('ETHUSDT',2050);await dayN('ETHUSDT',2010);await dayN('BTCUSDT',P0);
  n=await nLog();PX.ETHUSDT=2010;PX.BTCUSDT=P0;PX.SOLUSDT=100;await an(true);const B0=Math.floor(pgNow/MN)*MN,Hb=Math.floor(B0/H4)*H4+H4;
  SPIKE.ETHUSDT=[{t:B0+60*MN,l:1950},{t:B0+600*MN,h:2070},{t:B0+1150*MN,l:1990}];SPIKE.BTCUSDT=[{t:B0+300*MN,h:115.3},{t:B0+900*MN,l:lo}];
  await tua(B0+1200*MN-pgNow);await an(false);await wsMo();await tua(3000);await luu();let G=(await moi(n)).reverse();
  const L=luoi(G),cham=L.length==1?[...L[0].matchAll(/(▲ Lên|▼ Xuống) chạm mắc (-?\d+)/g)].map(m=>(m[1][0]=='▲'?'+':'-')+m[2]).join(' '):'',
   mong='-0 --1 --2 +-1 +0 +1 +2 +3 -2 -1 -0';
  ok('Mắc lưới, ẩn app 20 giờ (quá 1.000 nến 1 phút): một nhắc bù ghi đủ 11 lần chạm mắc theo đúng thứ tự (phút 60 thủng 1.950, phút 600 vượt 2.070, phút 1.150 xuống 1.990)',
   L.length==1&&/^Nhắc bù · /.test(L[0])&&cham==mong,L.length+' nhắc · '+(cham||L.map(x=>x.split('\n')[0]).join(' / '))+' · đúng: '+mong);
  const Bk=so(G),hg=Bk.map(g=>/\n(?:.*\n)*?BTCUSDT (lên|xuống) chạm mắc/.exec(g)).map(m=>m&&m[1]);
  ok(`Theo sổ, ẩn app 20 giờ: giá lên 115,3 rồi xuống ${lo}: 2 nhắc bù, nhắc lên trước, nhắc xuống sau (nhắc mới nhất đúng chiều giá đang ở)`,
   Bk.length==2&&Bk.every(g=>/^Nhắc bù · /.test(g))&&hg.join()=='lên,xuống',Bk.map(x=>x.split('\n')[0]).join(' / ')+' · chiều: '+hg.join(', '));
  {const H=await pg.evaluate(T=>T.map(t=>{const d=new Date(t),q=v=>String(v).padStart(2,'0');return q(d.getDate())+'/'+q(d.getMonth()+1)+' '+q(d.getHours())+':'+q(d.getMinutes())}),[300,600,900,1150].map(m=>B0+m*MN).concat(Hb)),
    tt=await txt('#botT'),dong=(await pg.evaluate(()=>(document.querySelector('#botT div')||{}).innerText||'')).split('\n').slice(1),
    can=[...(sl1>sl0?[[H[4],/SOLUSDT H4: dời cắt lỗ lên /]]:[]),[H[0],/BTCUSDT · PP1: MUA/],[H[0],/BTCUSDT lên tới 110\b/],[H[0],/BTCUSDT xuống tới 100\b/],[H[1],/ETHUSDT lên tới 2\.050/],[H[2],/BTCUSDT · PP1: MUA/],[H[3],/ETHUSDT xuống chạm mắc lưới 0\b/]];
   ok('Nhắc bù ghi giờ xảy ra (“Lúc …”, theo nến 1 phút): sổ phút 300 và 900, lưới lần chạm mắc cuối phút 1.150',
    Bk.length==2&&Bk[0].includes('Lúc '+H[0]+',')&&Bk[1].includes('Lúc '+H[2]+',')&&L.length==1&&L[0].includes('Lúc '+H[3]+','),[...Bk,...L].map(g=>(/Lúc [^,]*/.exec(g)||['không ghi giờ'])[0]).join(' / ')+' · đúng: '+[H[0],H[2],H[3]].join(' / '));
   const pp=`PP6 SOLUSDT · H4: Đang theo dõi lệnh MUA vào 105 · cắt lỗ ${String(sl1).replace('.',',')}`+(tp!=null?` · chốt lời ${String(tp).replace('.',',')}`:'');
   ok(`Khung nhắc tóm tắt cả đợt nhắc bù theo thứ tự thời gian xảy ra, có giờ từng nhắc (${can.length} nhắc: ${sl1>sl0?'PP6 dời cắt lỗ lúc nến H4 mới mở, ':''}sổ, hai mức giá BTCUSDT lặp lại 110 và 100 cùng phút 300, mức 2.050, sổ, lưới), rồi lệnh PP6 đang giữ: “${pp}”`,
    tt.includes(`Nhắc bù: ${can.length} nhắc trong lúc robot tạm dừng`)&&tt.includes(pp)&&dong.length==can.length&&can.every(([h,re],i)=>dong[i].startsWith(h+' · ')&&re.test(dong[i])),tt.replace(/\n/g,' ⏎ '))}
  SPIKE.ETHUSDT=SPIKE.BTCUSDT=null;await pg.evaluate(()=>{const b=document.getElementById('botTx');if(b)b.click()});n=await nLog();await an(true);await tua(30*MN);await an(false);await wsMo();await tua(3000);await luu();G=await moi(n);T0=Math.floor(pgNow/MN)*MN;
  ok('Ẩn rồi mở lại lần nữa: Mắc lưới và Theo sổ không nhắc trùng',!luoi(G).length&&!so(G).length,G.map(x=>x.split('\n')[0]).join(' / '));
  /* Sổ chưa xác nhận, giá lắc qua lại: dưới mắc có lệnh 0,3 bước → 1,3 bước → 0,3 → 1,3 → về giữa → 0,3 bước: chỉ hai kế hoạch khác nhau, mỗi kế hoạch nhắc một lần */
  const Y=[S.dn-0.3*S.st,S.dn-1.3*S.st,S.dn-0.3*S.st,S.dn-1.3*S.st,P0,S.dn-0.3*S.st],dem=[];
  for(const y of Y){const m=await nLog();await dayN('BTCUSDT',y);dem.push(so(await moi(m)).length)}
  ok('Theo sổ, giá lắc qua lại giữa các mắc khi sổ chưa xác nhận: mỗi kế hoạch chỉ nhắc một lần (không nhắc lại kế hoạch đã nhắc)',dem.join()=='1,1,0,0,0,0',
   'số nhắc theo từng giá '+Y.map(v=>+v.toFixed(2)).join(' → ')+': '+dem.join(', ')+' · đúng 1, 1, 0, 0, 0, 0');
  await dayN('BTCUSDT',P0);await dayN('ETHUSDT',2010);await dayN('SOLUSDT',sl1-1);await dayN('SOLUSDT',100);T0=Math.floor(pgNow/MN)*MN}
 /* Telegram báo lỗi rồi hết lỗi */
 TGFAIL=true;await pg.evaluate(()=>document.getElementById('r_test').click());await W(400);
 ok('Telegram lỗi: dòng trạng thái báo lỗi của Telegram',/Telegram: Telegram báo lỗi: Unauthorized/.test(await txt('#r_statT')),await txt('#r_statT'));
 TGFAIL=false;await pg.evaluate(()=>document.getElementById('r_test').click());await W(400);
 ok('Telegram hết lỗi: dòng trạng thái bỏ báo lỗi',!/Telegram báo lỗi/.test(await txt('#r_statT')),await txt('#r_statT'));
 /* Nhắc lại lệnh theo sổ chưa xác nhận: đặt 5 phút, tua 5 phút 20 giây */
 n=await nLog();await pg.evaluate(()=>{const e=document.getElementById('r_rep');e.value='5';e.dispatchEvent(new Event('change'))});
 await tua(5*6e4+2e4);await luu();G2=await moi(n);
 ok('Nhắc lại lệnh theo sổ chưa xác nhận sau 5 phút',G2.some(x=>/^Nhắc lại · BTCUSDT · PP1/.test(x)),G2.join(' | ')||'không có nhắc nào');

 /* Chưa từng lấy được giá (ví dụ bản lưu trong claude.ai bị chặn kết nối ra ngoài): giữ lời khuyên mở bản trên GitHub Pages. Thử cả bản tiếng Anh */
 for(const [lang,re] of [['vi',/Không lấy được giá\. Nếu bạn đang mở bản lưu trong claude\.ai/],['en',/Couldn't get prices\. If you.*claude\.ai.*GitHub Pages/]]){
  const p2=await br.newPage({viewport:{width:390,height:800}});p2.on('pageerror',e=>errs.push(e.message));
  await p2.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.abort());
  await p2.addInitScript(([l])=>{try{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('tl_set',JSON.stringify({lang:l}));localStorage.setItem('tl_bot',JSON.stringify({on:true,rules:[{id:'r1',t:'px',sym:'BTCUSDT',on:true,since:0,x:1,dir:-1}]}))}}catch(e){}},[lang]);
  await p2.goto('file://'+HTML);await p2.click('#tbBot');await p2.waitForTimeout(1200);const st=await p2.locator('#r_statT').innerText();
  ok(`Chưa từng lấy được giá (${lang}): báo đỏ, khuyên mở bản trên GitHub Pages`,re.test(st)&&/bad/.test(await p2.locator('#r_dot').getAttribute('class')),st);
  if(lang=='en'){const t2=await p2.evaluate(()=>{const n=document.getElementById('r_statT');n.textContent='Mất kết nối mạng. Robot tự kết nối lại khi có mạng và nhắc bù các lần giá chạm mức trong lúc mất.';return new Promise(r=>setTimeout(()=>r(n.textContent),300))});
   ok('Câu báo mất mạng có bản tiếng Anh',/^Network connection lost/.test(t2),t2)}
  await p2.close()}

 /* ===== 5. Dữ liệu trên máy ===== */
 console.log('— Dữ liệu trên máy: sao lưu, khôi phục, dữ liệu cũ, dữ liệu hỏng');
 const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'tl-'));
 const snap=P=>P.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^tl/.test(k)&&k!='tl_upd')o[k]=localStorage.getItem(k)}return o});
 const caiDat=async()=>{await pg.click('#logoB');await pg.click('#acSet');await W(150)};
 const taiLai=fn=>Promise.all([pg.waitForEvent('load'),fn()]).then(()=>W(600));
 /* Tắt robot để dữ liệu đứng yên khi so */
 await pg.click('#tbBot');if(/Tắt robot/.test(await txt('#r_on')))await $('#r_on').click();await W(500);
 /* Đổi một cài đặt (tên hiển thị) để có khóa tl_set, rồi chụp dữ liệu */
 await caiDat();await pg.fill('#s_nm','Người thử');await W(200);
 const goc=await snap(pg),J=k=>JSON.parse(goc[k]||'null');
 ok('Trước khi sao lưu có đủ dữ liệu để thử (2 sổ, nhắc, nhật ký lệnh PP6, cài đặt)',Object.keys(J('tlg_v1').books).length==2&&J('tl_bot').rules.length>=5&&J('tl_bot').jr.length>=1&&!!goc.tl_set,Object.keys(goc).join(', '));
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#s_bk')]);const fBk=path.join(TMP,dl.suggestedFilename());await dl.saveAs(fBk);
 const bk=JSON.parse(fs.readFileSync(fBk,'utf8'));
 ok('Sao lưu: tải file trading-lab-….json chứa đúng mọi khóa tl*',/^trading-lab-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())&&bk.app=='Trading Lab'&&JSON.stringify(Object.keys(bk.data).sort())==JSON.stringify(Object.keys(goc).sort())&&Object.keys(goc).every(k=>bk.data[k]===goc[k]),dl.suggestedFilename()+' · '+Object.keys(bk.data).join(','));
 /* Dấu trên trang: mất dấu = trang đã tải lại */
 await pg.evaluate(()=>window.__dau=1);const lan0=1;await pg.click('#s_clr');await W(400);const lan1=await pg.evaluate(()=>window.__dau||0);
 ok('Xóa toàn bộ: bấm lần đầu chỉ hỏi lại',lan0===lan1&&/Bấm lần nữa/.test(await txt('#s_clr'))&&Object.keys(await snap(pg)).length==Object.keys(goc).length,lan0===lan1?'':'bấm một lần đã xóa và tải lại');
 if(lan0===lan1)await taiLai(()=>pg.click('#s_clr'));let sau=await snap(pg);
 ok('Xóa toàn bộ: bấm lần hai xóa sổ, nhắc, cài đặt rồi tải lại',!sau.tlg_v1&&!sau.tl_set&&!(sau.tl_bot&&JSON.parse(sau.tl_bot).rules.length),Object.keys(sau).join(', '));
 await pg.click('#tbGop');ok('Sau khi xóa: Gộp lệnh báo chưa có sổ',/Chưa có sổ nào/.test(await txt('#g_bkInfo')));
 const fSai=path.join(TMP,'khong-phai.json');fs.writeFileSync(fSai,'{"x":1}');
 await caiDat();sau=await snap(pg);await pg.setInputFiles('#s_file',fSai);await W(300);
 ok('Khôi phục file không phải bản sao lưu: báo lỗi, không đổi dữ liệu',/không phải bản sao lưu/.test(await txt('#s_msg'))&&JSON.stringify(await snap(pg))==JSON.stringify(sau),await txt('#s_msg'));
 /* Dữ liệu có sau lần xóa (một khóa lạ) phải mất khi khôi phục: khôi phục thay hẳn, không trộn */
 await pg.evaluate(()=>localStorage.setItem('tl_thua','1'));
 await taiLai(()=>pg.setInputFiles('#s_file',fBk));sau=await snap(pg);
 ok('Khôi phục thay hẳn dữ liệu đang có (không trộn với dữ liệu sau lần xóa)',!('tl_thua' in sau));const S2=k=>JSON.parse(sau[k]||'null'),pick=b=>b&&JSON.stringify([b.rules,b.jr,b.log,b.cap,b.rk,b.rmax,b.tg,b.on]);
 ok('Khôi phục: sổ Gộp lệnh y nguyên (cả lịch sử, hoàn tác)',sau.tlg_v1===goc.tlg_v1);
 ok('Khôi phục: nhắc, nhật ký lệnh PP6, nhật ký nhắc, vốn/rủi ro, Telegram của Robot y nguyên',pick(S2('tl_bot'))===pick(J('tl_bot')));
 ok('Khôi phục: cài đặt (tên hiển thị) và mọi khóa khác có lại đủ',sau.tl_set===goc.tl_set&&/Người thử/.test(sau.tl_set)&&Object.keys(goc).every(k=>k in sau),Object.keys(goc).filter(k=>!(k in sau)).join(', '));
 await pg.click('#tbGop');ok('Khôi phục: Gộp lệnh hiện lại sổ BTCUSDT · PP1',/BTCUSDT · PP1/.test(await txt('#g_bkInfo')),await txt('#g_bkInfo'));
 /* Dữ liệu kiểu bản cũ, và mọi khóa lưu bị hỏng */
 const moTrang=async(seed,fn)=>{const P=await br.newPage({viewport:{width:390,height:800}}),E=[];P.on('pageerror',e=>E.push(e.message));
  await P.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.abort());
  await P.addInitScript(seed=>{if(sessionStorage.x)return;sessionStorage.x=1;for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v)},seed);
  await P.goto('file://'+HTML);await P.waitForTimeout(400);
  for(const t of ['tbLab','tbGop','tbLoc','tbLive','tbBot']){await P.click('#'+t);await P.waitForTimeout(t=='tbLive'?600:150);if(t=='tbLoc')for(const m of await P.$$eval('#f_seg [data-m]',B=>B.map(x=>x.dataset.m))){await P.click(`#f_seg [data-m=${m}]`);await P.waitForTimeout(100)}}
  const r=await fn(P);await P.close();return [r,E]};
 const [cu,E1]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[{id:'r1',t:'crt',sym:'BTCUSDT',on:true},{id:'r2',t:'px',sym:'ETHUSDT',on:true,x:3000,dir:1,since:0}],log:[]}),
  tl_saved:JSON.stringify([{l:'PP9: Donchian Breakout · vào 20 · ra 10',real:5,fl:0,pc:1},{l:'PP3: Direction Grid · lưới 1%',real:2,fl:0,pc:0.5}])},
  async P=>({b:JSON.parse(await P.evaluate(()=>localStorage.getItem('tl_bot'))),k:await P.locator('#cmp').innerText(),
   dn:await P.evaluate(()=>'PP'+(Object.keys(METHODS).indexOf('donch')+1)+': '+METHODS.donch.name.split(' (')[0])}));
 ok('Dữ liệu cũ: nhắc CRT đã bỏ được xóa và ghi vào nhật ký, nhắc mức giá giữ nguyên',cu.b.rules.length==1&&cu.b.rules[0].t=='px'&&/Đã bỏ 1 nhắc nến quét CRT/.test(cu.b.log[0]&&cu.b.log[0].title),JSON.stringify(cu.b.rules));
 ok(`Dữ liệu cũ: kịch bản PP9 Donchian đổi thành ${cu.dn}, Direction Grid hiện “Đã bỏ”`,cu.k.includes(cu.dn+' · vào 20')&&/Đã bỏ: Direction Grid/.test(cu.k),cu.k.replace(/\s+/g,' ').slice(0,200));
 ok('Dữ liệu cũ: không lỗi JS',!E1.length,E1.join(' | '));
 /* Nhắc PP6 còn dùng bộ “Đề xuất chung H4” cũ 30/15/1,5/1:3 (trước bản sửa vào lại sau chốt lời, 12/2026): đánh dấu; chưa có lệnh thì có nút “Dùng bộ mới”,
    đang theo dõi lệnh thì chỉ ghi “Đổi được khi … đã đóng”; bấm nút thì nhắc dùng bộ đề xuất mới, hết dấu; nhắc dùng bộ khác không bị đánh dấu */
 {const OLDP={n:30,x:15,atr:1.5,rr:3},rl=(id,p,pos)=>({id,t:'don',sym:'SOLUSDT',tf:'4h',side:'buy',p:{...p},on:true,pos:pos||null,since:0});
  const [dr,E3]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[rl('d1',OLDP),rl('d2',OLDP,{d:1,e:100,sl:90,s0:90,tp:130,t:0,j:'x'}),rl('d3',{n:20,x:10,atr:2,rr:0})],log:[]})},async P=>{
   const the=()=>P.$$eval('#r_rules .rule',D=>D.map(d=>({t:d.innerText,nr:!!d.querySelector('[data-a=nr]')})));
   const a=await the();await P.click('#r_rules [data-a=nr]');await P.waitForTimeout(600);/* Robot lưu trễ 300 ms */
   const ref=await P.evaluate(()=>METHODS.donch.opt.ref);
   return{a,b:await the(),ref,p:JSON.parse(await P.evaluate(()=>localStorage.getItem('tl_bot'))).rules.map(r=>r.p)}});
  const cu=/Bộ đề xuất cũ 30\/15\/1,5\/1:3/,{a,b,ref,p}=dr,ten=`Kênh vào ${ref.n} · ra ${ref.x} nến · cắt lỗ ${String(ref.atr).replace('.',',')} × ATR · chốt 1:${ref.rr}`;
  ok('Robot: nhắc PP6 dùng bộ đề xuất cũ được đánh dấu, có nút “Dùng bộ mới”; đang theo dõi lệnh thì chỉ ghi “Đổi được khi lệnh đang theo dõi đã đóng”; bộ khác không bị đánh dấu',
   a.length==3&&cu.test(a[0].t)&&a[0].nr&&!/Đổi được khi/.test(a[0].t)&&cu.test(a[1].t)&&!a[1].nr&&/Đổi được khi lệnh đang theo dõi đã đóng/.test(a[1].t)&&!cu.test(a[2].t)&&!a[2].nr,JSON.stringify(a));
  ok(`Robot: bấm “Dùng bộ mới” thì nhắc dùng bộ đề xuất mới (${ten}), lưu lại, hết dấu; nhắc đang có lệnh giữ bộ cũ`,
   JSON.stringify(p[0])==JSON.stringify(ref)&&JSON.stringify(p[1])==JSON.stringify(OLDP)&&b[0].t.includes(ten)&&!cu.test(b[0].t)&&!b[0].nr&&cu.test(b[1].t),JSON.stringify({p,b}));
  ok('Nhắc PP6 bộ cũ: không lỗi JS',!E3.length,E3.join(' | '))}
 /* Nhật ký lệnh PP6 tách theo bộ thông số: ô chọn bộ (mặc định bộ của lệnh mới nhất), số liệu và câu so với chạy thử theo bộ đang chọn; “Tất cả” thì nhắc đang gộp;
    một bộ thì ẩn ô chọn; CSV có cột bộ thông số. Số liệu tính lại độc lập: R thực tế = ((giá ra − giá vào) × chiều − phí × giá vào) ÷ |giá vào − cắt lỗ ban đầu| */
 {const NEW={n:30,x:10,atr:3,rr:5},OLD={n:30,x:15,atr:1.5,rr:3},J=(id,t,q,rS,ef,xf)=>({id,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:100+10*q.rr,t,q,st:'closed',x:xf||110,tx:t+1e6,why:'chốt lời',rS,ef,xf});
  const jr=[J('a',5e12,NEW,1.2,100.1,110),J('b',4e12,NEW,-1,100,90),J('c',3e12,OLD,3,100,130),J('d',2e12,OLD,-1,100,90),J('e',1e12,OLD,-1,null,null)],fee=0.1;
  const rT=j=>j.ef&&j.xf?((j.xf-j.ef)-fee/100*j.ef)/Math.abs(j.ef-j.sl0):null,tb=L=>{const a=L.map(rT).filter(v=>v!=null);return a.reduce((x,y)=>x+y,0)/a.length};
  const so=t=>parseFloat(String(t).replace(/−/g,'-').replace(',','.'));
  const doc=async P=>({o:await P.$$eval('#r_jset option',O=>O.map(o=>({v:o.value,t:o.textContent,s:o.selected}))),an:await P.$eval('#r_jsetW',e=>e.hidden),
   S:await P.$$eval('#r_jS div',D=>Object.fromEntries(D.map(d=>[d.querySelector('span').textContent,d.querySelector('b').textContent]))),N:await P.$eval('#r_jN',e=>e.textContent),n:await P.$$eval('#r_j [data-j]',D=>D.length)});
  const [nk,E4]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr,jfee:fee})},async P=>{const a=await doc(P);
   await P.selectOption('#r_jset','4h|30/15/1.5/3');await P.waitForTimeout(100);const b=await doc(P);await P.selectOption('#r_jset','');await P.waitForTimeout(100);const c=await doc(P);
   await P.evaluate(()=>document.getElementById('r_jcsv').click());const csv=await P.$eval('#r_jtx',e=>e.value);return{a,b,c,csv}});
  const {a,b,c,csv}=nk,s1=[],s2=[],s3=[];
  if(a.an||a.o.length!=3||!a.o[1].s||a.o[1].v!='4h|30/10/3/5'||!/^Tất cả · 5 lệnh$/.test(a.o[0].t)||!/30\/10\/3\/1:5 · 2 lệnh · Đề xuất chung H4/.test(a.o[1].t)||!/30\/15\/1,5\/1:3 · 3 lệnh · bộ đề xuất cũ/.test(a.o[2].t))s1.push('ô chọn: '+JSON.stringify(a.o));
  if(a.S['Lệnh đã đóng']!='2'||Math.abs(so(a.S['R TB thực tế sau phí'])-tb(jr.slice(0,2)))>0.006||!/khoảng \+0,18R mỗi lệnh, thắng khoảng 37%/.test(a.N)||a.n!=2)s1.push('bộ mới: '+JSON.stringify({S:a.S,N:a.N,n:a.n})+' · R TB đúng '+tb(jr.slice(0,2)).toFixed(3));
  if(b.S['Lệnh đã đóng']!='3 (2 có giá khớp)'||Math.abs(so(b.S['R TB thực tế sau phí'])-tb(jr.slice(2)))>0.006||Math.abs(so(b.S['R TB theo tín hiệu'])-1/3)>0.006||!/khoảng \+0,15R mỗi lệnh, thắng khoảng 32%/.test(b.N)||b.n!=3)s2.push('bộ cũ: '+JSON.stringify({S:b.S,N:b.N,n:b.n})+' · R TB đúng '+tb(jr.slice(2)).toFixed(3));
  if(c.S['Lệnh đã đóng']!='5 (4 có giá khớp)'||Math.abs(so(c.S['R TB thực tế sau phí'])-tb(jr))>0.006||!/Đang gộp nhiều bộ thông số/.test(c.N)||/khoảng \+0,/.test(c.N)||c.n!=5)s2.push('tất cả: '+JSON.stringify({S:c.S,N:c.N,n:c.n}));
  const CL=csv.split('\n'),ib=CL[0].split(',').indexOf('bo_thong_so'),cb=l=>l.split(',')[ib];if(ib<0||cb(CL[CL.length-1])!='30/10/3/5'||cb(CL[1])!='30/15/1.5/3')s3.push('CSV: '+CL[0]+' … '+CL[1]+' … '+CL[CL.length-1]);
  ok('Nhật ký lệnh PP6 nhiều bộ thông số: ô chọn bộ (mặc định bộ của lệnh mới nhất, số lệnh từng bộ); số liệu và câu chạy thử của bộ mới (+0,18R, thắng 37%)',!s1.length,s1.join(' | '));
  ok('Nhật ký lệnh PP6: chọn bộ cũ thì số liệu chỉ của bộ đó và câu chạy thử của bộ cũ (+0,15R, thắng 32%); “Tất cả” thì gộp và nhắc chọn một bộ để so',!s2.length,s2.join(' | '));
  ok('Nhật ký lệnh PP6: CSV có cột bộ thông số',!s3.length,s3.join(' | '));
  const [mt,E5]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr:jr.slice(2),jfee:fee})},doc);
  ok('Nhật ký lệnh PP6 một bộ thông số: ẩn ô chọn, câu chạy thử theo bộ đó',mt.an&&/khoảng \+0,15R mỗi lệnh, thắng khoảng 32%/.test(mt.N)&&mt.n==3,JSON.stringify(mt));
  ok('Nhật ký theo bộ thông số: không lỗi JS',!E4.length&&!E5.length,[...E4,...E5].join(' | '))}

 /* Nhận xét tự động của nhật ký PP6 (#r_jV), tính lại độc lập:
    trượt giá + phí thực tế g = TB(R thực tế − R tín hiệu); chạy thử tính a = −TB(0,1% × giá vào ÷ |giá vào − cắt lỗ|); x = g − a;
    từ 10 lệnh có đủ giá khớp: x > −0,05R → “sát chạy thử”; x ≤ −0,05R mà |x| ≤ 2 sai số chuẩn → “còn dao động nhiều”; còn lại cảnh báo kèm % lợi thế chạy thử;
    từ 20 lệnh và có số chạy thử: R TB ± 2 sai số chuẩn so với chạy thử (thấp hơn rõ rệt / cao hơn / chưa khác) */
 {const Q={n:30,x:10,atr:3,rr:5},fee=0.1,EDGE=0.18;
  const T=(i,w,ef,xf)=>({id:'v'+i,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-i*1e9,q:Q,st:'closed',x:w?150:90,tx:5e12-i*1e9+1,why:w?'chốt lời':'cắt lỗ',rS:w?5:-1,ef,xf});
  /* n lệnh, lệnh thứ i thắng khi i % m == 0; trượt giá vào/ra theo hàm sv(i), sx(i) (tỷ lệ) */
  const mk=(n,m,sv,sx)=>Array.from({length:n},(_,i)=>{const w=i%m==0;return T(i,w,100*(1+sv(i)),(w?150:90)*(1-sx(i)))});
  const rT=j=>((j.xf-j.ef)-fee/100*j.ef)/Math.abs(j.ef-j.sl0),cT=j=>0.001*j.ef/Math.abs(j.ef-j.sl0);
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,se=a=>{const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1)/a.length)};
  const so=t=>parseFloat(String(t).replace(/−/g,'-').replace(',','.')),r2=v=>Math.round(v*100)/100;
  const CASE={
   it:mk(9,3,i=>0.01,i=>0.01),                                  /* 9 lệnh: chưa nhận xét dù trượt giá lớn */
   tot:mk(12,3,i=>0.0005*(1+i%3),i=>0.0005),                     /* trượt giá nhỏ */
   on:mk(10,3,i=>i%5==1?0.04:0,i=>0),                           /* 2/10 lệnh trượt giá lớn: dao động nhiều */
   xau:mk(12,3,i=>0.008*(1+(i%3)*0.3),i=>0.004),                 /* trượt giá lớn đều */
   r25:mk(25,6,i=>0.001,i=>0.0005),                             /* 25 lệnh, R TB gần chạy thử */
   r25x:mk(25,40,i=>0.001,i=>0.0005),                           /* 25 lệnh gần như toàn thua */
   r25t:mk(25,2,i=>0.001,i=>0.0005)};                           /* 25 lệnh thắng nửa số: cao hơn chạy thử */
  const KQ={},EV=[];
  for(const [k,jr] of Object.entries(CASE)){const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr,jfee:fee})},
    /* mỗi ý: số liệu (trong “Số liệu chi tiết”) + kết luận, nối theo thứ tự cũ */
    P=>P.$eval('#r_jV',D=>[...D.querySelectorAll('[data-v]')].map(d=>{const z=D.querySelector(`[data-d="${d.dataset.v}"]`);return{c:'verd '+d.className,t:(z?z.textContent+' ':'')+d.textContent,sp:d.querySelectorAll('span').length}})));KQ[k]=v;EV.push(...E)}
  const sl=jr=>{const g=mean(jr.map(j=>rT(j)-j.rS)),a=-mean(jr.map(cT)),X=jr.map(j=>rT(j)-j.rS+cT(j));return{g,a,x:mean(X),se:se(X)}};
  const truot=(k,lop,re)=>{const v=KQ[k][0],e=sl(CASE[k]),m=v&&v.t.match(/TB (\S+)R mỗi lệnh, chạy thử tính (\S+)R/),bad=[];
   if(!v||!v.c.includes(lop)||!re.test(v.t)||!m||Math.abs(so(m[1])-r2(e.g))>0.006||Math.abs(so(m[2])-r2(e.a))>0.006)bad.push(k+': '+JSON.stringify(v)+' · đúng g '+e.g.toFixed(3)+' a '+e.a.toFixed(3)+' x '+e.x.toFixed(3)+' 2SE '+(2*e.se).toFixed(3));return bad};
  const e1=sl(CASE.xau),tl=Math.round(-e1.x/EDGE*100);
  ok('Nhận xét nhật ký PP6: dưới 10 lệnh có đủ giá khớp thì chưa nhận xét',!KQ.it.length,JSON.stringify(KQ.it));
  ok('Nhận xét nhật ký PP6: trượt giá + phí sát chạy thử (x > −0,05R) → “sát chạy thử”, số thực tế và giả định đúng',sl(CASE.tot).x>-0.05&&!truot('tot','ok',/sát chạy thử/).length,truot('tot','ok',/sát chạy thử/).join(' | '));
  ok('Nhận xét nhật ký PP6: kém hơn nhưng trong 2 sai số chuẩn → “còn dao động nhiều: chờ thêm lệnh”, không cảnh báo',sl(CASE.on).x<=-0.05&&-sl(CASE.on).x<=2*sl(CASE.on).se&&!truot('on','verd',/còn dao động nhiều/).length&&!KQ.on[0].c.includes('wn'),truot('on','verd',/còn dao động nhiều/).join(' | ')+' '+JSON.stringify(KQ.on));
  const mx=KQ.xau[0]&&KQ.xau[0].t.match(/mất thêm khoảng (\S+)R mỗi lệnh, bằng (\d+)% lợi thế chạy thử/);
  ok(`Nhận xét nhật ký PP6: trượt giá lớn → cảnh báo “mất thêm ${String(r2(-e1.x)).replace(".",",")}R mỗi lệnh, bằng ${tl}% lợi thế chạy thử”, khuyên xem cách vào lệnh; mỗi câu một <span> để dịch`,
   !truot('xau','wn',/Xem lại cách vào lệnh/).length&&mx&&Math.abs(so(mx[1])-r2(-e1.x))<0.006&&Math.abs(+mx[2]-tl)<=1&&KQ.xau[0].sp==2,truot('xau','wn',/./).join(' | ')+' '+JSON.stringify(KQ.xau));
  const rr=k=>{const A=CASE[k].map(rT),m=mean(A),s=se(A);return{m,lo:m-2*s,hi:m+2*s}},rv=(k,lop,re)=>{const e=rr(k),v=KQ[k][1],z=v&&v.t.match(/R TB thực tế (\S+)R, khoảng tin cậy (\S+)R đến (\S+)R với 25 lệnh/);
   return v&&v.c.includes(lop)&&re.test(v.t)&&z&&[e.m,e.lo,e.hi].every((y,i)=>Math.abs(so(z[i+1])-r2(y))<0.006)?'':k+': '+JSON.stringify(v)+' · đúng '+[e.m,e.lo,e.hi].map(y=>y.toFixed(3)).join(' / ')};
  const g1=rr('r25'),g2=rr('r25x'),g3=rr('r25t');
  ok('Nhận xét nhật ký PP6: từ 20 lệnh, R TB kèm khoảng tin cậy ±2 sai số chuẩn; chạy thử trong khoảng → “chưa khác chạy thử”',g1.lo<EDGE&&EDGE<g1.hi&&!rv('r25','verd',/chưa khác chạy thử \(\+0,18R\)/)&&!KQ.r25[1].c.includes('wn'),rv('r25','verd',/chưa khác/));
  ok('Nhận xét nhật ký PP6: chạy thử trên khoảng tin cậy → cảnh báo “thấp hơn chạy thử rõ rệt”',g2.hi<EDGE&&!rv('r25x','wn',/thấp hơn chạy thử \(\+0,18R\) rõ rệt/),rv('r25x','wn',/thấp hơn/));
  ok('Nhận xét nhật ký PP6: chạy thử dưới khoảng tin cậy → “cao hơn chạy thử”, nhắc có thể do may mắn',g3.lo>EDGE&&!rv('r25t','ok',/cao hơn chạy thử.*may mắn/),rv('r25t','ok',/cao hơn/));
  const [en,E6]=await moTrang({tl_set:JSON.stringify({lang:'en'}),tl_bot:JSON.stringify({on:false,rules:[],log:[],jr:CASE.xau,jfee:fee})},P=>P.$eval('#r_jV',e=>e.textContent));
  ok('Nhận xét nhật ký PP6 tiếng Anh: dịch đủ cả ba câu',/^Slippage \+ fees cost about .*Review how you enter.*Actual slippage \+ fees average/.test(en)&&!/[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđ]/i.test(en),en);
  ok('Nhận xét nhật ký PP6: không lỗi JS',!EV.length&&!E6.length,[...EV,...E6].join(' | '))}

 /* So kiểu lệnh vào (ô “Kiểu lệnh vào”), tính lại độc lập: phần trượt giá + phí thêm so với chạy thử của từng lệnh x = R thực tế − R tín hiệu + 0,1% × giá vào ÷ |giá vào − cắt lỗ|;
    cả hai kiểu có lệnh mà một kiểu dưới 10 lệnh → ghi số lệnh từng kiểu; đủ 10 mỗi kiểu → TB từng kiểu, khác ≥ 0,05R và vượt 2 sai số chuẩn của hiệu → kiểu ít trượt hơn, không thì “Chưa khác nhau rõ”;
    mọi lệnh đã ghi là lệnh chờ mà vẫn trượt nhiều → lời khuyên không bảo “đặt sẵn lệnh chờ”; CSV có cột kieu_lenh */
 {const Q={n:30,x:10,atr:3,rr:5},fee=0.1;
  const mk=(n,sv,ot,o=0)=>Array.from({length:n},(_,i)=>{const w=i%3==0,x=w?150:90;return{id:ot+o+i,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-(i+o)*1e9,q:Q,st:'closed',x,tx:5e12-(i+o)*1e9+1,why:w?'chốt lời':'cắt lỗ',rS:w?5:-1,ef:100*(1+sv*(1+(i%3)*0.3)),xf:x*(1-0.0005),ot}});
  const xT=j=>((j.xf-j.ef)-fee/100*j.ef)/Math.abs(j.ef-j.sl0)-j.rS+0.001*j.ef/Math.abs(j.ef-j.sl0),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,
   se=a=>{const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1)/a.length)},so=t=>parseFloat(String(t).replace(/−/g,'-').replace(',','.')),r2=v=>Math.round(v*100)/100;
  const CASE={it:[...mk(12,0.008,'mkt'),...mk(3,0.0005,'stop',20)],ro:[...mk(12,0.008,'mkt'),...mk(11,0.0005,'stop',20)],
   ng:[...mk(12,0.0005,'mkt'),...mk(11,0.006,'stop',20)],gan:[...mk(12,0.002,'mkt'),...mk(11,0.0022,'stop',20)],cho:mk(12,0.008,'stop'),khong:mk(12,0.008,undefined)};
  const KQ={},EV=[];let csv='';
  for(const [k,jr] of Object.entries(CASE)){const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr,jfee:fee})},async P=>{
    if(k=='ro'){await P.evaluate(()=>document.getElementById('r_jcsv').click());csv=await P.$eval('#r_jtx',e=>e.value)}
    return P.$eval('#r_jV',D=>[...D.querySelectorAll('[data-v]')].map(d=>{const z=D.querySelector(`[data-d="${d.dataset.v}"]`);return{c:'verd '+d.className,t:(z?z.textContent+' ':'')+d.textContent}}))});KQ[k]=v;EV.push(...E)}
  const ki=k=>KQ[k].find(v=>/kiểu lệnh/.test(v.t)),bad=[];
  const ss=k=>{const S=CASE[k].filter(j=>j.ot=='stop').map(xT),M=CASE[k].filter(j=>j.ot=='mkt').map(xT);return{ms:mean(S),mm:mean(M),df:mean(S)-mean(M),sd:Math.sqrt(se(S)**2+se(M)**2),nS:S.length,nM:M.length}};
  const so2=(k,lop,re)=>{const v=ki(k),e=ss(k),m=v&&v.t.match(/lệnh chờ đặt sẵn (\S+)R mỗi lệnh \((\d+) lệnh\), lệnh thị trường (\S+)R \((\d+) lệnh\)/),z=v&&v.t.match(/khoảng (\S+)R mỗi lệnh\.$/);
   if(!v||!v.c.includes(lop)||!re.test(v.t)||!m||Math.abs(so(m[1])-r2(e.ms))>0.006||+m[2]!=e.nS||Math.abs(so(m[3])-r2(e.mm))>0.006||+m[4]!=e.nM||(z&&Math.abs(so(z[1])-r2(Math.abs(e.df)))>0.006))
    bad.push(k+': '+JSON.stringify(v)+' · đúng '+[e.ms,e.mm,e.df,2*e.sd].map(y=>y.toFixed(3)).join(' / '));return v};
  ok('So kiểu lệnh vào: một kiểu dưới 10 lệnh → ghi số lệnh từng kiểu, cần ít nhất 10 lệnh mỗi kiểu',ki('it')&&/lệnh chờ đặt sẵn 3 lệnh, lệnh thị trường 12 lệnh có đủ giá khớp; cần ít nhất 10 lệnh mỗi kiểu/.test(ki('it').t),JSON.stringify(KQ.it));
  const e1=ss('ro'),e2=ss('ng'),e3=ss('gan');
  so2('ro','ok',/Lệnh chờ đặt sẵn ít trượt giá hơn khoảng/);so2('ng','ok',/Lệnh thị trường ít trượt giá hơn khoảng/);so2('gan','verd',/chưa khác nhau rõ/);
  ok('So kiểu lệnh vào: đủ 10 lệnh mỗi kiểu → TB từng kiểu đúng; lệnh chờ ít trượt hơn rõ → nói lệnh chờ; ngược lại → nói lệnh thị trường; khác nhau nhỏ → “Chưa khác nhau rõ”',
   e1.df>=0.05&&e1.df>2*e1.sd&&-e2.df>=0.05&&-e2.df>2*e2.sd&&(Math.abs(e3.df)<0.05||Math.abs(e3.df)<=2*e3.sd)&&!bad.length&&!/ít trượt/.test(ki('gan')?.t||''),bad.join(' | '));
  const kh=v=>v&&/Xem lại cách vào lệnh \(đặt sẵn lệnh chờ/.test(v.t);
  ok('Trượt giá nhiều mà mọi lệnh đã ghi là lệnh chờ đặt sẵn → lời khuyên xem phí sàn, lệnh chờ vẫn trượt khi giá chạy nhanh (không bảo “đặt sẵn lệnh chờ”); chưa ghi kiểu lệnh thì giữ lời khuyên cũ; không có dòng so kiểu lệnh khi chỉ có một kiểu',
   KQ.cho[0]&&/Các lệnh đã ghi là lệnh chờ đặt sẵn: xem lại phí sàn/.test(KQ.cho[0].t)&&!kh(KQ.cho[0])&&kh(KQ.khong[0])&&!ki('cho')&&!ki('khong'),JSON.stringify([KQ.cho,KQ.khong]));
  const CL=csv.split('\n'),ik=CL[0].split(',').indexOf('kieu_lenh'),ck=l=>l.split(',')[ik];ok('Nhật ký PP6: CSV có cột kieu_lenh (cho / thi_truong)',ik>=0&&CL.slice(1).some(l=>ck(l)=='cho')&&CL.slice(1).some(l=>ck(l)=='thi_truong'),CL[0]+' … '+CL[1]);
  ok('So kiểu lệnh vào: không lỗi JS',!EV.length,EV.join(' | '))}

 /* Nhận xét nhật ký PP6 gộp một khung: mỗi ý chỉ ghi kết luận (từ 2 ý thì một danh sách), mỗi ý giữ màu riêng, đúng thứ tự trượt giá → kiểu lệnh → R TB;
    số liệu (TB thực tế, chạy thử, khoảng tin cậy) thu vào “Số liệu chi tiết” (đóng sẵn), mỗi ý một đoạn cùng thứ tự;
    mép trái vàng khi có cảnh báo, xanh khi mọi ý đều tốt, không tô khi có ý trung tính */
 {const Q={n:30,x:10,atr:3,rr:5};
  const mk=(n,sv,ot,o,m=3)=>Array.from({length:n},(_,i)=>{const w=(i+o)%m==0,x=w?150:90;return{id:'g'+(ot||'')+o+i,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-(i+o)*1e9,q:Q,st:'closed',x,tx:1,why:'x',rS:w?5:-1,ef:100*(1+sv*(1+(i%3)*0.3)),xf:x*(1-0.0005),ot}});
  const CASE={xau:[...mk(12,0.008,'mkt',0),...mk(13,0.0005,'stop',12)],tot:mk(25,0.0003,undefined,0,2),tron:mk(25,0.0003,undefined,0,6),mot:mk(12,0.0003,undefined,0)},KQ={},EV=[];
  for(const [k,jr] of Object.entries(CASE)){const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr})},P=>P.$eval('#r_jV',e=>{const b=e.firstElementChild,dt=b&&b.querySelector('details');
    return{n:e.children.length,tag:b&&b.tagName,c:b&&b.className,it:[...e.querySelectorAll('[data-v]')].map(l=>[l.tagName,l.className,l.textContent]),
     mau:[...e.querySelectorAll('[data-v]')].map(l=>getComputedStyle(l).color),dt:dt?[dt.open,dt.querySelector('summary').textContent,[...dt.querySelectorAll('[data-d]')].map(d=>[d.dataset.d,d.textContent,d.checkVisibility()])]:null}}));KQ[k]=v;EV.push(...E)}
  const x=KQ.xau,t=KQ.tot,m=KQ.mot,z=KQ.tron,bad=[],cl=v=>JSON.stringify(v.it.map(l=>l[1]));
  if(x.n!=1||x.tag!='DIV'||!/\bone\b/.test(x.c)||!/\blw\b/.test(x.c)||cl(x)!='["wn","ok",""]'||x.it.some(l=>l[0]!='LI')||!/^Trượt giá \+ phí mất thêm/.test(x.it[0][2])||!/^Lệnh chờ đặt sẵn ít trượt/.test(x.it[1][2])||!/^R TB thực tế chưa khác/.test(x.it[2][2]))bad.push('có cảnh báo: '+JSON.stringify(x.it));
  if(x.it.some(l=>/chạy thử tính|khoảng tin cậy|\(\d+ lệnh\)/.test(l[2])))bad.push('kết luận còn số liệu chi tiết: '+JSON.stringify(x.it));
  const d=x.dt;if(!d||d[0]||d[1]!='Số liệu chi tiết'||JSON.stringify(d[2].map(q=>q[0]))!='["0","1","2"]'||d[2].some(q=>q[2])||!/^Trượt giá \+ phí thực tế TB .*chạy thử tính/.test(d[2][0][1])||!/^Trượt giá \+ phí so với chạy thử theo kiểu lệnh/.test(d[2][1][1])||!/^R TB thực tế \S+R, khoảng tin cậy/.test(d[2][2][1]))bad.push('số liệu chi tiết: '+JSON.stringify(d));
  if(x.mau[0]==x.mau[1]||x.mau[0]==x.mau[2])bad.push('mỗi ý không giữ màu riêng: '+JSON.stringify(x.mau));
  if(t.n!=1||!/\blo\b/.test(t.c)||/\blw\b/.test(t.c)||cl(t)!='["ok","ok"]')bad.push('mọi ý tốt: '+JSON.stringify(t));
  if(z.n!=1||/\b(lo|lw)\b/.test(z.c)||cl(z)!='["ok",""]')bad.push('tốt + trung tính: '+JSON.stringify(z));
  if(m.n!=1||m.it.length!=1||m.it[0][0]!='P'||cl(m)!='["ok"]'||!/^Trượt giá \+ phí sát chạy thử/.test(m.it[0][2])||!m.dt||m.dt[2].length!=1)bad.push('một ý: '+JSON.stringify(m));
  ok('Nhận xét nhật ký PP6 gộp một khung: chỉ kết luận, số liệu thu vào “Số liệu chi tiết”, mỗi ý giữ màu, đúng thứ tự, mép trái theo mức nặng nhất',!bad.length&&!EV.length,bad.concat(EV).join(' | '))}

 /* Trang Tài khoản (bấm logo): tóm tắt nhật ký PP6 — số lệnh đã đóng (không tính lệnh đang mở, không vào), trượt giá + phí TB = TB(R thực tế − R tín hiệu) của lệnh có đủ giá khớp,
    dưới 10 lệnh ghi kèm số lệnh, tô vàng khi nhận xét nhật ký cảnh báo trượt giá, không tô xanh số âm; nhật ký trống thì không có dòng */
 {const Q={n:30,x:10,atr:3,rr:5},fee=0.1;
  const mk=(n,sv,ex=[])=>Array.from({length:n},(_,i)=>{const w=i%3==0,x=w?150:90;return{id:'k'+i,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-i*1e9,q:Q,st:'closed',x,tx:5e12-i*1e9+1,why:'x',rS:w?5:-1,ef:100*(1+sv*(1+(i%3)*0.3)),xf:x*(1-0.0005)}}).concat(ex);
  const them=[{id:'mo',sym:'ETHUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:6e12,q:Q,st:'open',ef:101},{id:'bo',sym:'ETHUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:6e12,q:Q,st:'skip',x:90,rS:-1}];
  const rT=j=>((j.xf-j.ef)-fee/100*j.ef)/Math.abs(j.ef-j.sl0),g=jr=>{const a=jr.filter(j=>j.st=='closed'&&j.ef&&j.xf).map(j=>rT(j)-j.rS);return a.reduce((x,y)=>x+y,0)/a.length};
  const so=t=>parseFloat(String(t).replace(/−/g,'-').replace(',','.'));
  const CASE={rong:[],it:mk(4,0.008,them),xau:mk(12,0.008,them),tot:mk(12,0.0005)},KQ={},EV=[];
  for(const [k,jr] of Object.entries(CASE)){const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr,jfee:fee})},async P=>{await P.click('#logoB');await P.waitForTimeout(300);
    return P.$$eval('#acB .pr',D=>Object.fromEntries(D.map(d=>[d.querySelector('span').textContent,{t:d.querySelector('b').textContent,c:d.querySelector('b').className}])))});KQ[k]=v;EV.push(...E)}
  const L='Lệnh PP6 đã đóng (nhật ký)',T='Trượt giá + phí TB',bad=[];
  if(KQ.rong[L]||KQ.rong[T])bad.push('nhật ký trống mà có dòng');
  for(const [k,n,lop] of [['it',4,''],['xau',12,'wn'],['tot',12,'']]){const v=KQ[k],t=v[T],m=t&&t.t.match(/^(\S+)R( · (\d+) lệnh)?$/);
   if(!v[L]||v[L].t!=String(n)||!m||Math.abs(so(m[1])-Math.round(g(CASE[k])*100)/100)>0.006||(n<10)!=!!m[2]||(m[3]&&+m[3]!=n)||(lop?!t.c.split(' ').includes(lop):/\b(wn|pos)\b/.test(t.c)))
    bad.push(k+': '+JSON.stringify({L:v[L],T:t})+' · đúng '+g(CASE[k]).toFixed(3))}
  ok('Trang Tài khoản: tóm tắt nhật ký PP6 (số lệnh đã đóng, trượt giá + phí TB; dưới 10 lệnh ghi số lệnh; tô vàng khi cảnh báo, không tô xanh; nhật ký trống thì ẩn)',!bad.length,bad.join(' | '));
  ok('Trang Tài khoản với nhật ký PP6: không lỗi JS',!EV.length,EV.join(' | '))}

 /* Trượt giá theo phần và theo sản phẩm (mục #r_jDW), tính lại độc lập theo R của từng lệnh (rk = |giá khớp vào − cắt lỗ ban đầu|):
    lúc ra = (giá khớp ra − tín hiệu ra) × chiều ÷ rk; phí = −phí × giá khớp vào ÷ rk; lúc vào = (R thực tế − R tín hiệu) − lúc ra − phí;
    từng sản phẩm: TB(R thực tế − R tín hiệu), xấu nhất trước, kèm số lệnh; lời khuyên khi cảnh báo theo phần mất nhiều nhất so với chạy thử
    (lúc ra → đặt sẵn cắt lỗ/chốt lời; phí vượt 0,1% → xem cấp phí; lúc vào → đặt sẵn lệnh chờ); CSV thêm truot_vao_R, truot_ra_R; chưa có giá khớp thì ẩn mục */
 {const Q={n:30,x:10,atr:3,rr:5};
  const mk=(n,sv,sx,syms)=>Array.from({length:n},(_,i)=>{const w=i%3==0,x=w?150:90;return{id:'t'+i,sym:syms[i%syms.length],tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-i*1e9,q:Q,st:'closed',x,tx:5e12-i*1e9+1,why:'x',rS:w?5:-1,ef:100*(1+sv*(1+(i%3)*0.2)),xf:x*(1-sx*(1+(i%2)))}});
  const CASE={ra:[mk(12,0.0005,0.006,['BTCUSDT','ETHUSDT','SOLUSDT','BTCUSDT']),0.1],vao:[mk(12,0.008,0.0003,['BTCUSDT']),0.1],phi:[mk(12,0.0002,0.0002,['BTCUSDT','ETHUSDT']),0.8],
   rong:[mk(3,0,0,['BTCUSDT']).map(j=>({...j,ef:null,xf:null})),0.1]},KQ={},EV=[];
  for(const [k,[jr,fee]] of Object.entries(CASE)){const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr,jfee:fee})},async P=>{
    await P.evaluate(()=>{document.getElementById('r_jDW').open=true;document.getElementById('r_jcsv').click()});await P.waitForTimeout(100);
    return{an:await P.$eval('#r_jDW',e=>e.hidden),D:await P.$$eval('#r_jD div',D=>D.map(d=>[d.querySelector('span').textContent,d.querySelector('b').textContent])),
     V:await P.$eval('#r_jV',e=>e.textContent),csv:await P.$eval('#r_jtx',e=>e.value)}});KQ[k]=v;EV.push(...E)}
  const so=t=>parseFloat(String(t).replace(/−/g,'-').replace(',','.')),r2=v=>Math.round(v*100)/100,bad=[];
  const tinh=(jr,fee)=>{const rk=j=>Math.abs(j.ef-j.sl0),rT=j=>((j.xf-j.ef)*j.d-fee/100*j.ef)/rk(j),P=jr.map(j=>{const X=(j.xf-j.x)*j.d/rk(j),F=-fee/100*j.ef/rk(j);return{s:j.sym,g:rT(j)-j.rS,X,F,E:rT(j)-j.rS-X-F}});
   const m=(a,k)=>a.reduce((z,p)=>z+p[k],0)/a.length,G={};for(const p of P)(G[p.s]=G[p.s]||[]).push(p);
   return{E:m(P,'E'),X:m(P,'X'),F:m(P,'F'),A:-m(jr.map(j=>({v:0.001*j.ef/rk(j)})),'v'),sp:Object.entries(G).map(([k,a])=>[k,m(a,'g'),a.length]).sort((x,y)=>x[1]-y[1]),P}};
  for(const k of ['ra','vao','phi']){const [jr,fee]=CASE[k],e=tinh(jr,fee),v=KQ[k],D=v.D;
   if(v.an||D.length<3||Math.abs(so(D[0][1])-r2(e.E))>0.006||Math.abs(so(D[1][1])-r2(e.X))>0.006||Math.abs(so(D[2][1])-r2(e.F))>0.006)bad.push(k+' phần: '+JSON.stringify(D.slice(0,3))+' · đúng '+[e.E,e.X,e.F].map(y=>y.toFixed(3)).join(' / '));
   const sp=D.slice(3),want=e.sp.length>1?e.sp:[];
   if(sp.length!=want.length||sp.some((d,i)=>d[0]!=`${want[i][0]} · ${want[i][2]} lệnh`||Math.abs(so(d[1])-r2(want[i][1]))>0.006))bad.push(k+' sản phẩm: '+JSON.stringify(sp)+' · đúng '+JSON.stringify(want.map(w=>[w[0],w[1].toFixed(3),w[2]])));
   const CL=v.csv.split('\n'),H=CL[0].split(','),iv=H.indexOf('truot_vao_R'),ir=H.indexOf('truot_ra_R'),L=CL[CL.length-1].split(','),p0=e.P[0];
   if(iv<0||ir<0||Math.abs(+L[iv]-p0.E)>0.0006||Math.abs(+L[ir]-p0.X)>0.0006)bad.push(k+' CSV: '+CL[0]+' … '+CL[CL.length-1]+' · đúng '+p0.E.toFixed(3)+' / '+p0.X.toFixed(3))}
  ok('Trượt giá theo phần (lúc vào, lúc ra, phí) và theo sản phẩm (xấu nhất trước, kèm số lệnh) đúng số tính lại; CSV có truot_vao_R, truot_ra_R; chưa có giá khớp thì ẩn mục',!bad.length&&KQ.rong.an,bad.join(' | ')+(KQ.rong.an?'':' · mục không ẩn khi chưa có giá khớp'));
  const ev=tinh(...CASE.vao),er=tinh(...CASE.ra),ep=tinh(...CASE.phi);
  ok('Lời khuyên theo phần mất nhiều nhất: lúc ra → đặt sẵn cắt lỗ/chốt lời; lúc vào → đặt sẵn lệnh chờ; phí vượt 0,1% → xem cấp phí',
   er.X<er.E&&er.X<er.F-er.A&&/Phần lớn mất ở lúc thoát/.test(KQ.ra.V)&&!/Xem lại cách vào lệnh/.test(KQ.ra.V)&&
   ev.E<ev.X&&ev.E<ev.F-ev.A&&/Xem lại cách vào lệnh \(đặt sẵn lệnh chờ/.test(KQ.vao.V)&&!/Phần lớn/.test(KQ.vao.V)&&
   ep.F-ep.A<ep.E&&ep.F-ep.A<ep.X&&/Phần lớn là phí/.test(KQ.phi.V),JSON.stringify([KQ.ra.V,KQ.vao.V,KQ.phi.V]));
  ok('Trượt giá theo phần và theo sản phẩm: không lỗi JS',!EV.length,EV.join(' | '))}

 /* Danh sách nhật ký thu gọn: chỉ 10 lệnh mới nhất của bộ đang chọn, nút “Xem thêm” mở thêm 10 (còn ≤ 10 thì không ghi “còn”),
    đổi bộ thông số thì về 10; nút trong thẻ lệnh một dòng ở 320 px; thao tác trên lệnh đã mở thêm không thu gọn lại */
 {const QA={n:30,x:10,atr:3,rr:5},QB={n:20,x:10,atr:2,rr:0};
  const jr=Array.from({length:27},(_,i)=>({id:'k'+i,sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,t:5e12-i*1e9,q:i%7==3?QB:QA,st:'closed',x:90,tx:5e12-i*1e9+1,why:'x',rS:-1,ef:100,xf:90}));
  const A=jr.filter(j=>j.q===QA).map(j=>j.id),B=jr.filter(j=>j.q===QB).map(j=>j.id);
  const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr})},async P=>{
   await P.setViewportSize({width:320,height:800});await P.waitForTimeout(100);
   const xem=async()=>({ids:await P.$$eval('#r_j [data-j]',a=>a.map(e=>e.dataset.j)),m:await P.$eval('#r_jMore',e=>e.textContent).catch(()=>null)}),K=[];
   K.push(await xem());
   const nut=await P.$$eval('#r_j .rule .row button',a=>a.map(e=>{const r=e.getBoundingClientRect(),n=e.nextElementSibling||e.previousElementSibling;return Math.abs(r.top-n.getBoundingClientRect().top)<1&&r.height<45}));
   await P.click('#r_jMore');K.push(await xem());await P.click('#r_jMore');K.push(await xem());
   const id15=K[2].ids[15];await P.click(`#r_j [data-j=${id15}] summary`,{timeout:2000}).catch(()=>{});await P.click(`#r_j [data-j=${id15}] button[data-ja=skip]`,{timeout:2000}).catch(()=>{});await P.waitForTimeout(400);K.push(await xem());
   const st15=await P.evaluate(id=>JSON.parse(localStorage.getItem('tl_bot')).jr.find(j=>j.id==id).st,id15);
   const op=await P.$$eval('#r_jset option',a=>a.map(o=>o.value));const ob=op.find(o=>o.endsWith('20/10/2/0'));await P.selectOption('#r_jset',ob);K.push(await xem());
   await P.selectOption('#r_jset',op.find(o=>o.endsWith('30/10/3/5')));K.push(await xem());
   return{K,nut,st15,id15}});
  const K=v.K,eq=(x,y)=>JSON.stringify(x)==JSON.stringify(y),bad=[];
  if(!eq(K[0].ids,A.slice(0,10))||K[0].m!=`Xem thêm 10 lệnh (còn ${A.length-10})`)bad.push('đầu: '+JSON.stringify(K[0]));
  if(!eq(K[1].ids,A.slice(0,20))||K[1].m!=`Xem thêm ${A.length-20} lệnh`)bad.push('xem thêm 1: '+JSON.stringify(K[1]));
  if(!eq(K[2].ids,A)||K[2].m!==null)bad.push('xem thêm 2: '+JSON.stringify(K[2]));
  if(!eq(K[3].ids,A)||v.st15!='skip')bad.push('bỏ lệnh thứ 16: '+v.st15+' '+K[3].ids.length);
  if(!eq(K[4].ids,B)||K[4].m!==null)bad.push('bộ B: '+JSON.stringify(K[4]));
  if(!eq(K[5].ids,A.slice(0,10)))bad.push('về bộ A không thu gọn lại: '+K[5].ids.length);
  if(!v.nut.length||v.nut.some(x=>!x))bad.push('nút trong thẻ lệnh không một dòng ở 320 px: '+JSON.stringify(v.nut));
  ok('Nhật ký PP6 thu gọn: 10 lệnh mới nhất của bộ đang chọn, “Xem thêm” thêm 10, đổi bộ thì về 10, nút một dòng ở 320 px',!bad.length&&!E.length,bad.concat(E).join(' | '))}

 /* Thẻ lệnh đã đóng và đủ giá khớp: ô nhập và nút thu vào dòng “Khớp vào → ra · kiểu lệnh”, bấm mới mở; lệnh đang mở hay thiếu giá khớp vẫn hiện ô nhập;
    thẻ đang sửa giữ mở sau khi vẽ lại (cả khi vừa đủ giá khớp), thẻ đã đóng lại giữ đóng */
 {const Q={n:30,x:10,atr:3,rr:5},L0={id:'f0',sym:'BTCUSDT',tf:'4h',d:1,e:100,sl0:90,tp:150,q:Q,why:'x'};
  const jr=[{...L0,id:'f0',t:5e12,st:'open',ef:100.05},{...L0,id:'f1',t:4e12,st:'closed',x:90,tx:1,rS:-1,ef:100.05,xf:89.91,ot:'stop'},
   {...L0,id:'f2',t:3e12,st:'closed',x:90,tx:1,rS:-1,ef:100.05},{...L0,id:'f3',t:2e12,st:'closed',x:150,tx:1,rS:5,ef:100.05,xf:149.85,ot:'mkt'},
   {...L0,id:'f4',t:1e12,st:'closed',x:90,tx:1,rS:-1,ef:100.2,xf:89.5}];
  const [v,E]=await moTrang({tl_bot:JSON.stringify({on:false,rules:[],log:[],jr})},async P=>{
   const xem=()=>P.$$eval('#r_j [data-j]',a=>a.map(e=>{const d=e.querySelector('details.jf'),i=e.querySelector('input[data-f=xf]');
    return[e.dataset.j,d?(d.open?'mở':'đóng'):'-',d?d.querySelector('summary').textContent:'',!!(i&&i.checkVisibility())]}));
   /* thao tác hỏng (bản lỗi) không làm dừng cả bài: chờ ngắn rồi đi tiếp, kết quả sai sẽ bị bắt ở bước so */
   const tap=s=>P.click(s,{timeout:2000}).catch(()=>{}),sua=async(id,v)=>{const s=`#r_j [data-j=${id}] input[data-f=xf]`;await P.fill(s,v,{timeout:2000}).then(()=>P.press(s,'Tab')).catch(()=>{});await P.waitForTimeout(400)};
   const K=[await xem()];
   await sua('f2','89.8');K.push(await xem());
   await tap('#r_j [data-j=f1] summary');await sua('f1','89.7');K.push(await xem());
   await tap('#r_j [data-j=f1] summary');await P.waitForTimeout(100);await sua('f2','89.6');K.push(await xem());
   const luu=await P.evaluate(()=>JSON.parse(localStorage.getItem('tl_bot')).jr.filter(j=>j.id=='f1'||j.id=='f2').map(j=>j.xf));
   return{K,luu}});
  const K=v.K,bad=[],eq=(x,y)=>JSON.stringify(x)==JSON.stringify(y);
  const D0=[['f0','-','',true],['f1','đóng','Khớp 100,05 → 89,91 · lệnh chờ',false],['f2','-','',true],['f3','đóng','Khớp 100,05 → 149,85 · thị trường',false],['f4','đóng','Khớp 100,2 → 89,5',false]];
  if(!eq(K[0],D0))bad.push('ban đầu: '+JSON.stringify(K[0]));
  if(!eq(K[1][2],['f2','mở','Khớp 100,05 → 89,8',true]))bad.push('vừa đủ giá khớp không giữ mở: '+JSON.stringify(K[1][2]));
  if(!eq(K[2][1],['f1','mở','Khớp 100,05 → 89,7 · lệnh chờ',true]))bad.push('mở rồi sửa: '+JSON.stringify(K[2][1]));
  if(K[3][1][1]!='đóng'||K[3][2][1]!='mở')bad.push('đóng lại không giữ đóng khi thẻ khác vẽ lại: '+JSON.stringify(K[3].slice(1,3)));
  if(!eq(v.luu,[89.7,89.6]))bad.push('lưu: '+JSON.stringify(v.luu));
  ok('Nhật ký PP6: thẻ đủ giá khớp thu ô nhập vào dòng “Khớp … → …”, thẻ đang sửa giữ mở, đóng lại giữ đóng',!bad.length&&!E.length,bad.concat(E).join(' | '))}
 const HONG=['tl_set','tl_saved','tl_lsrc','tl_labsrc','tl_live','tlg_v1','tl_loc','tl_optui','tl_opt','tl_dm','tl_ind2','tl_ind','tl_corr','tl_trend','tl_tab','tl_bot','tl_tabs'];
 const [hg,E2]=await moTrang(Object.fromEntries(HONG.map(k=>[k,'{hỏng'])),async P=>{await P.click('#tbGop');return{g:await P.locator('#g_bkInfo').innerText(),
  st:await P.evaluate(()=>({g:localStorage.getItem('tlg_v1_hong'),b:localStorage.getItem('tl_bot_hong'),l:(JSON.parse(localStorage.getItem('tl_bot')||'{}').log||[]).map(e=>e.title)}))}});
 ok(`Mọi khóa lưu bị hỏng (${HONG.length} khóa): app vẫn mở đủ 5 tab, không lỗi JS`,!E2.length&&/Chưa có sổ nào/.test(hg.g),E2.join(' | ')||hg.g);
 ok('Sổ hỏng: báo “dữ liệu sổ bị hỏng, hãy khôi phục”, không báo nhầm “trình duyệt không cho lưu”',!/không cho lưu/.test(hg.g)&&/bị hỏng/.test(hg.g),hg.g);
 ok('Sổ và Robot hỏng: giữ bản gốc ở tlg_v1_hong, tl_bot_hong (có trong file sao lưu), Robot ghi vào nhật ký nhắc',hg.st.g=='{hỏng'&&hg.st.b=='{hỏng'&&hg.st.l.includes('Dữ liệu Robot trên máy bị hỏng'),JSON.stringify(hg.st));
 fs.rmSync(TMP,{recursive:true,force:true});

 ok('Không có lỗi JS',!errs.length,errs.join(' | '));
 console.log(`\n${nOk} đạt, ${nBad} sai`);await br.close();process.exit(nBad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
