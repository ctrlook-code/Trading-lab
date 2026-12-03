// Kiểm video minh hoạ khớp với logic phương pháp (chạy trước khi đăng, sau mọi lần sửa phương pháp có DEMO).
// node .claude/skills/cai-thien-trading-lab/scripts/kiem_video.js index.html
// 1. Video Ví dụ: chạy hàm make trên nến dựng sẵn với thông số ví dụ, nhật ký sự kiện phải đúng DEMO[k].expect,
//    và mọi lớp {k:'tr',n} của kịch bản phải có lệnh thứ n trong nhật ký.
// 2. Nến ẩn w (để tính chỉ báo) không được tạo mẫu nào, kể cả với thông số dễ nhất, để không sinh lệnh ẩn ảnh hưởng phần video.
// 3. Chế độ “Thông số của tôi”: thử mặc định, bộ đề xuất và nhiều tổ hợp thông số; phải tạo được các bước, không lỗi, chú thích không rỗng.
const {loadDemo}=require('./methods.js');
const X=loadDemo(process.argv[2]||'index.html');let bad=0;
const say=(ok,t)=>{console.log((ok?'✓ ':'✗ ')+t);if(!ok)bad++};
for(const k of Object.keys(X.DEMO)){const d=X.DEMO[k],m=X.METHODS[k];
 const t=X.demoTrace(k),g=X.demoSig(t.tr);say(g===d.expect,k+' · Ví dụ: nhật ký '+(g===d.expect?'khớp':g+' ≠ mong đợi '+d.expect));
 const n=t.tr.filter(e=>e.k=='in').length,need=Math.max(0,...d.sc.flatMap(s=>(s.ov||[]).filter(o=>o.k=='tr').map(o=>o.n)));
 say(need<=n,k+' · Ví dụ: kịch bản cần '+need+' lệnh, nhật ký có '+n);
 const sc=X.demoRes(d,t.tr,t.p);say(sc.every((s,i)=>s.cap&&s.n>=(i?sc[i-1].n:0)&&s.n<=d.b.length),k+' · Ví dụ: '+sc.length+' bước, số nến tăng dần');
 if(d.w&&d.w.length){const loose=[{pat:'both',side:'both',cond:'wick',b2w:0,b1:0,ema:0},{pat:'both',side:'both',cond:'pct',b2p:1e9,b1:0,ema:0}];
  const bad=loose.flatMap(P=>{const r=X.demoTrace(k,P);return r.raw.filter(e=>e.c2!=null&&e.c2<=r.W)});
  say(!bad.length,k+' · '+d.w.length+' nến ẩn không tạo mẫu nào'+(bad.length?': '+JSON.stringify(bad.slice(0,3)):''))}
 if(!X.demoAuto)continue;
 const def={};m.params.forEach(z=>def[z.k]=z.v);const sets=[{},m.opt&&m.opt.ref||{}];
 const sel=m.params.filter(z=>z.t=='sel'&&z.k!='tfz');
 // Mọi tổ hợp ô chọn (mẫu, chiều, điều kiện) × vài mức thân nến 2, chốt lời, giữ lệnh, tối đa lệnh
 const comb=sel.reduce((a,z)=>a.flatMap(o=>z.o.map(v=>({...o,[z.k]:Array.isArray(v)?v[0]:v}))),[{}]);
 for(const c of comb)for(const v of [0.3,1,3])for(const rr of [1,2,5])for(const h of [0,2])for(const mx of [0,1])for(const a of [0,0.25,0.6])sets.push({...c,b2w:v,b2p:v*50,rr,hold:h,max:mx,cost:h?0.1:0,b1:a,ema:mx?200:0});
 let ok=0,err=[],evN=0;
 for(const P of sets){try{const u={...def,...P},r=X.demoTrace(k,{...u,tfz:'data',ema:0}),s=X.demoAuto(d,r.p,r.tr);
   if(!s.length||s.some(z=>!z.cap||/undefined|NaN/.test(z.cap)))throw Error('chú thích lỗi: '+s.map(z=>z.cap).join(' | '));
   if(!d.pU(r.p,u)||/undefined|NaN/.test(d.pU(r.p,u)))throw Error('ghi chú lỗi');ok++;evN+=r.tr.length}catch(e){err.push(JSON.stringify(P)+': '+e.message)}}
 say(!err.length,k+' · Thông số của tôi: '+ok+'/'+sets.length+' bộ chạy được'+(err.length?'\n   '+err.slice(0,5).join('\n   '):''));}
console.log(bad?'\n'+bad+' lỗi: sửa video (đường giá DEMO[k].b, expect, kịch bản) cho khớp logic trước khi đăng.':'\nVideo khớp logic.');
process.exit(bad?1:0);
