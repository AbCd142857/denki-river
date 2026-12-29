// OCCTO 系統情報サービスの連系線潮流実績（5分値）を1日分保存する
// 使い方: node tools/occto.mjs YYYY/MM/DD 出力フォルダ [all|list|01,02,...]（全13本で約2分）
import fs from 'fs';
const [,,day,out,which='list']=process.argv;
const U='https://occtonet3.occto.or.jp/public/dfw/RP11/OCCTO/SD/',ck={};
async function post(p,b,ajax){const r=await fetch(U+p,{method:'POST',signal:AbortSignal.timeout(30000),headers:{'content-type':'application/x-www-form-urlencoded; charset=UTF-8',cookie:Object.entries(ck).map(e=>e.join('=')).join('; '),...(ajax?{sdReqType:'AJAX','X-Requested-With':'XMLHttpRequest'}:{})},body:b&&new URLSearchParams(b).toString()});
 for(const c of r.headers.getSetCookie()){const[k,v]=c.split(';')[0].split(/=(.*)/s);ck[k]=v}return r}
await post('LOGIN_login');
const h=await (await post('CA01S070C',{'fwExtention.pathInfo':'CA01S070C','fwExtention.prgbrh':'0'})).text();
const F={};for(const m of h.matchAll(/<(?:input|select)[^>]*>/g)){const n=/\bname="([^"]*)"/.exec(m[0]),v=/value="([^"]*)"/.exec(m[0]);if(n&&!/type="button"/.test(m[0]))F[n[1]]=v?v[1]:''}
const act=async(s,ajax=true)=>{F['fwExtention.actionType']='reference';F['fwExtention.actionSubType']=s;const r=await post('CA01S070C',F,ajax);if(!ajax)return r;const j=await r.json(),hd=j.root.bizRoot?.header||{};for(const k in hd)if(k in F&&hd[k]?.value!=null)F[k]=hd[k].value;return j};
const i=await act('initDisplay');
if(which==='list'){console.log(JSON.stringify(i).slice(0,3500));process.exit()}
fs.mkdirSync(out,{recursive:true});
const lines=which==='all'?Array.from({length:15},(_,i)=>String(i+1).padStart(2,'0')).filter(c=>c!=='12'&&c!=='13'):which.split(',');
for(const c of lines){F.tgtRkl=c;F.spcDay=day;const s0=await act('headerInput');if(s0.root.errMessage?.length)console.log('検索',JSON.stringify(s0.root.errMessage));F.tgtRkl=c;F.spcDay=day;const o=await act('ok');if(o.root.errMessage?.length||!F.downloadKey){console.log(c,JSON.stringify(o).slice(0,900));continue}
 const r=await act('download',false),b=Buffer.from(await r.arrayBuffer());fs.writeFileSync(`${out}/${c}.csv`,b);console.log(c,r.status,r.headers.get('content-type'),b.length);F.downloadKey='';await new Promise(r=>setTimeout(r,800))}
