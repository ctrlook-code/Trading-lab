// Nạp đúng code phương pháp của app (METHODS) để chạy thử trong Node.
// const {loadMethods,feedBars}=require('./methods.js');const M=loadMethods('index.html');
// const q={};M.donch.params.forEach(z=>q[z.k]=z.v);Object.assign(q,{capital:1000,risk:1,cost:0.1});
// const s=M.donch.make(q,bars[0].o);s.B=bars;feedBars(s,bars);console.log(s.real+s.fl);
const fs=require('fs');
/* Nạp cả khai báo tối ưu (METHODS[k].opt: grid, ref, slots…) nằm giữa const NO= và const COMMON= */
function loadMethods(html){
 const src=fs.readFileSync(html,'utf8'),a=src.indexOf('const LG='),b=src.indexOf('const COMMON=');
 if(a<0||b<0)throw Error('Không tìm thấy khối METHODS (const LG= … const COMMON=) trong '+html);
 return new Function('fmt','cls','bars',src.slice(a,b)+';return METHODS')(v=>String(v),()=>'',[])}
/* Đường giá giả định trong nến giống app: nến tăng O→L→H→C, nến giảm O→H→L→C */
const PTS=b=>b.c>=b.o?[b.o,b.l,b.h,b.c]:[b.o,b.h,b.l,b.c];
function feedBars(s,bars,onBar){bars.forEach((b,i)=>{s.cb=i+1;for(const v of PTS(b))if(Math.abs(v-s.x)>1e-12)s.feed(v);if(onBar)onBar(s,i)});return s}
/* Nạp thêm video minh hoạ (DEMO, demoTrace, demoSig, demoRes, demoAuto) cùng khối METHODS, để kiểm video khớp với logic */
function loadDemo(html){
 const src=fs.readFileSync(html,'utf8'),a=src.indexOf('const LG='),b=src.indexOf('const COMMON=');
 if(a<0||b<0||!src.slice(a,b).includes('const DEMO='))throw Error('Không tìm thấy khối DEMO trong khối METHODS của '+html);
 /* Giống fmt của app (giá nhỏ hơn 1 gọi với d ≥ 5 thì giữ khoảng 4 chữ số có nghĩa) */
 const fmt=(v,d=2)=>{if(!isFinite(v))return'–';const a=Math.abs(v);if(d>=5&&a>0&&a<1)d=Math.min(12,Math.max(d,Math.ceil(-Math.log10(a))+3));if(a<.5*10**-d)v=0;return Number(v).toLocaleString('vi-VN',{maximumFractionDigits:d})};
 return new Function('fmt','cls','bars',src.slice(a,b)+';return {METHODS,DEMO,demoTrace,demoExec,demoGenCRT,demoGenGrid,demoGenDon,donAuto,demoGSig,gridAuto,demoSig,demoRes,demoAuto}')(fmt,()=>'',[])}
module.exports={loadMethods,loadDemo,feedBars,PTS};
