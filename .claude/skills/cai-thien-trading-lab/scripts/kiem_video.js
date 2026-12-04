// Kiểm video minh hoạ khớp với logic phương pháp (chạy trước khi đăng, sau mọi lần sửa phương pháp có DEMO).
// node .claude/skills/cai-thien-trading-lab/scripts/kiem_video.js index.html
// 1. Mẫu kiểm tra (app không hiện, video trong app luôn theo thông số đang nhập): chạy hàm make trên nến dựng sẵn với thông số mẫu, nhật ký sự kiện phải đúng DEMO[k].expect,
//    và mọi lớp {k:'tr',n} của kịch bản phải có lệnh thứ n trong nhật ký.
// 2. Nến ẩn w (để tính chỉ báo) không được tạo mẫu nào, kể cả với thông số dễ nhất, để không sinh lệnh ẩn ảnh hưởng phần video.
// 3. Chế độ “Thông số của tôi”: phương pháp có bộ tạo giá (DEMO[k].gen) phải đủ mọi tình huống thông số cho phép (hoặc báo không thể
//    xảy ra), đủ trường hợp bị loại của từng bộ lọc, mỗi chương đã chạy lại bằng make; phương pháp chưa có thì chạy trên nến dựng sẵn.
// 4. Phương pháp chỉ có bộ tạo giá (lưới PP1–PP5, PP6: DEMO[k].gen, không có nến dựng sẵn b/sc): mẫu kiểm tra = gen(thông số mẫu dụ p),
//    chữ ký demoGSig phải đúng DEMO[k].expect (cố ý đổi video thì ghi lại expect); dò nhiều bộ thông số: không chương nào dựng hỏng
//    (G.fail rỗng — tình huống không dựng được phải có lý do trong G.no), mọi chú thích, ghi chú, tổng kết không có undefined/NaN.
const {loadDemo}=require('./methods.js');
const X=loadDemo(process.argv[2]||'index.html');let bad=0;
const say=(ok,t)=>{console.log((ok?'✓ ':'✗ ')+t);if(!ok)bad++};
for(const k of Object.keys(X.DEMO)){const d=X.DEMO[k],m=X.METHODS[k];
 if(d.gen&&!d.sc){genOnly(k,d,m);continue}
 const t=X.demoTrace(k),g=X.demoSig(t.tr);say(g===d.expect,k+' · mẫu: nhật ký '+(g===d.expect?'khớp':g+' ≠ mong đợi '+d.expect));
 const n=t.tr.filter(e=>e.k=='in').length,need=Math.max(0,...d.sc.flatMap(s=>(s.ov||[]).filter(o=>o.k=='tr').map(o=>o.n)));
 say(need<=n,k+' · mẫu: kịch bản cần '+need+' lệnh, nhật ký có '+n);
 const sc=X.demoRes(d,t.tr,t.p);say(sc.every((s,i)=>s.cap&&s.n>=(i?sc[i-1].n:0)&&s.n<=d.b.length),k+' · mẫu: '+sc.length+' bước, số nến tăng dần');
 if(d.w&&d.w.length){const loose=[{pat:'both',side:'both',cond:'wick',b2w:0,b1:0,ema:0},{pat:'both',side:'both',cond:'pct',b2p:1e9,b1:0,ema:0}];
  const bad=loose.flatMap(P=>{const r=X.demoTrace(k,P);return r.raw.filter(e=>e.c2!=null&&e.c2<=r.W)});
  say(!bad.length,k+' · '+d.w.length+' nến ẩn không tạo mẫu nào'+(bad.length?': '+JSON.stringify(bad.slice(0,3)):''))}
 if(!X.demoAuto)continue;
 const def={};m.params.forEach(z=>def[z.k]=z.v);const sets=[{},m.opt&&m.opt.ref||{}];
 const sel=m.params.filter(z=>z.t=='sel'&&z.k!='tfz');
 const comb=sel.reduce((a,z)=>a.flatMap(o=>z.o.map(v=>({...o,[z.k]:Array.isArray(v)?v[0]:v}))),[{}]);
 if(!d.gen){
  // Phương pháp chưa có bộ tạo giá: chạy thông số của người dùng trên nến dựng sẵn
  for(const c of comb)for(const v of [0.3,1,3])for(const rr of [1,2,5])for(const h of [0,2])for(const mx of [0,1])for(const a of [0,0.25,0.6])sets.push({...c,b2w:v,b2p:v*50,rr,hold:h,max:mx,cost:h?0.1:0,b1:a,ema:mx?200:0});
  let ok=0,err=[];
  for(const P of sets){try{const u={...def,...P},r=X.demoTrace(k,{...u,tfz:'data',ema:0}),s=X.demoAuto(d,r.p,r.tr);
    if(!s.length||s.some(z=>!z.cap||/undefined|NaN/.test(z.cap)))throw Error('chú thích lỗi: '+s.map(z=>z.cap).join(' | '));
    if(!d.pU(r.p,u)||/undefined|NaN/.test(d.pU(r.p,u)))throw Error('ghi chú lỗi');ok++}catch(e){err.push(JSON.stringify(P)+': '+e.message)}}
  say(!err.length,k+' · Thông số của tôi: '+ok+'/'+sets.length+' bộ chạy được'+(err.length?'\n   '+err.slice(0,5).join('\n   '):''));continue}
 /* 3. Bộ tạo giá (PP7): mỗi tình huống thông số cho phép (mẫu × chiều × màu nến 1) phải có chương đã kiểm bằng make
    hoặc nằm trong danh sách không thể xảy ra; mỗi bộ lọc đang bật có trường hợp bị loại (hoặc lý do không thể);
    giữ lệnh > 0 có chương thoát theo thời gian; không chương nào dựng hỏng. */
 for(const c of comb)for(const v of [0,0.3,1,3])for(const rr of [0.5,2,5])for(const h of [0,3])for(const a of [0,0.25,1.5])for(const e of [0,200])
  sets.push({...c,b2w:v,b2p:v*50,rr,hold:h,b1:a,ema:e,max:h?1:0,cost:h?0.1:0});
 let ok=0,err=[],nch=0,nimp=0;
 for(const P of sets){try{const q={...def,...P,tfz:'data'},G=d.gen(q);
   if(G.fail.length)throw Error('chưa dựng được: '+G.fail.join(', '));
   const pats=q.pat=='both'?['sw','bo']:[q.pat],sides=q.side=='both'?[1,-1]:q.side=='buy'?[1]:[-1],nm=new Set(G.ch.filter(c=>c.kd=='tr').map(c=>c.name));
   for(const t of pats)for(const dd of sides)for(const col of [1,-1]){const tag={sw:'Quét râu',bo:'Phá vỡ'}[t]+' · '+(dd>0?'mua':'bán')+' · nến 1 '+(col>0?'tăng':'giảm');
    if(!nm.has(tag)&&!G.imp.some(z=>z.t==t&&z.d==dd&&z.col==col))throw Error('thiếu tình huống '+tag)}
   for(const c of G.ch.filter(c=>c.kd=='tr')){const i=c.tr.find(e=>e.k=='in'),o=c.tr.find(e=>e.k=='out');if(!i||!o||c.tr.length!=2)throw Error(c.name+': nhật ký '+JSON.stringify(c.tr))}
   if(G.nt){const need=[q.b1>0&&'b1',(q.cond!='wick'||q.b2w>0)&&'b2',q.ema>0&&'ema',(q.pat!='both'||q.side!='both')&&'pick'].filter(Boolean);
    for(const w of need)if(!G.ch.some(c=>c.kd=='rej'&&c.tr.length==1&&c.tr[0].why==w)&&!G.imp.some(z=>z.rej==w))throw Error('thiếu trường hợp bị loại '+w);
    if(q.hold>0&&!G.ch.some(c=>c.kd=='time'&&c.tr.some(e=>e.why=='time')))throw Error('thiếu thoát theo thời gian')}
   else if(!G.no.length)throw Error('không có tình huống vào lệnh mà không giải thích');
   for(const c of G.ch){const s=X.demoAuto({b:c.b},q,c.tr);if(s.some(z=>!z.cap||/undefined|NaN/.test(z.cap)))throw Error(c.name+': chú thích lỗi')}
   if(/undefined|NaN/.test(d.pU(q)+G.no.join(' ')))throw Error('ghi chú lỗi');ok++;nch+=G.ch.length;nimp+=G.imp.length}catch(e){err.push(JSON.stringify(P)+': '+e.message)}}
 say(!err.length,k+' · Thông số của tôi (giá tự tạo): '+ok+'/'+sets.length+' bộ đủ tình huống, '+nch+' chương đã kiểm bằng make, '+nimp+' tình huống không thể xảy ra có lý do'+(err.length?'\n   '+err.slice(0,5).join('\n   '):''))}
function genOnly(k,d,m){const def={};m.params.forEach(z=>def[z.k]=z.v);const bl=t=>/undefined|NaN/.test(t);
 const chk=q=>{const G=d.gen({...def,...q,tfz:'data'}),Q={...def,...q,tfz:'data'};if(G.fail.length)throw Error('chưa dựng được: '+G.fail.join(', '));if(!G.ch.length)throw Error('không có chương nào');
  for(const c of G.ch){if(!c.tr.length&&!c.xs)throw Error(c.name+': không có sự kiện nào để kể');const s=d.auto(c.b,Q,c.tr,c);if(!s.length||s.some(z=>!z.cap||bl(z.cap)))throw Error(c.name+': chú thích lỗi')}
  if(bl(d.pU(Q)+G.no.join(' ')+(d.sum?d.sum(G,Q):'')))throw Error('ghi chú lỗi');return G};
 try{const g=X.demoGSig(chk(d.p));say(g===d.expect,k+' · mẫu (giá tự tạo theo thông số mẫu): '+(g===d.expect?'nhật ký khớp':g+' ≠ mong đợi '+d.expect))}catch(e){say(false,k+' · mẫu: '+e.message)}
 const sets=[];
 if(k=='donch'){for(const side of ['buy','both','sell'])for(const ent of ['stop','close'])for(const n of [2,5,20,55])for(const x of [1,3,10,30])for(const atr of [0,2])for(const rr of [0,0.5,3,8])for(const hold of [0,1,5,20])
  sets.push({side,ent,n,x,atr,rr,hold,cost:hold?0.1:0,risk:hold==5?0.5:2});for(const side of ['buy','both'])for(const ent of ['stop','close'])sets.push({side,ent,n:200,x:30,atr:4,rr:1,hold:0})}
 else if(k=='infinity'){for(const mode of ['pct','abs'])for(const step of [0.1,0.5,1,3,10])for(const capital of [100,1e4,1e8])for(const split of [5,50,70,90,99,100])sets.push({mode,step,capital,split})}
 else for(const mode of ['pct','abs'])for(const step of [0.1,0.5,1,3,10])for(const qty of [0.01,1,50])for(const max of [0,1,2,3,4,6,12])for(const cap of [0,5,30,1e6])sets.push({mode,step,qty,max,cap});
 let ok=0,nch=0,nno=0,err=[];for(const P of sets){try{const G=chk(P);ok++;nch+=G.ch.length;nno+=G.no.length}catch(e){err.push(JSON.stringify(P)+': '+e.message)}}
 say(!err.length,k+' · Thông số của tôi (giá tự tạo): '+ok+'/'+sets.length+' bộ dựng đủ, '+nch+' chương đã kiểm bằng make, '+nno+' ghi chú tình huống không dựng được'+(err.length?'\n   '+err.slice(0,5).join('\n   '):''))}
console.log(bad?'\n'+bad+' lỗi: sửa video (đường giá DEMO[k].b, expect, kịch bản) cho khớp logic trước khi đăng.':'\nVideo khớp logic.');
process.exit(bad?1:0);
