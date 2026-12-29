// 今日の実績を OCCTO から取り、公開版が読む live.json を作る（約90秒。1時間に1回まで）
// 使い方: node tools/live.mjs 出力.json [保存済みCSVのフォルダ YYYY-MM-DD]
import fs from 'fs';import os from 'os';import path from 'path';import {execFileSync} from 'child_process';import {fileURLToPath} from 'url';
const [,,out,from,fromDay]=process.argv,here=path.dirname(fileURLToPath(import.meta.url));
const NAMES=['北海道','東北','東京','中部','北陸','関西','中国','四国','九州','沖縄'],LINES={'01':[1,2],'02':[2,3],'03':[3,4],'04':[4,6],'05':[4,5],'06':[5,6],'07':[6,7],'08':[6,8],'09':[7,8],'10':[7,9]};
const NONE=['04','05','06']; // 2026年4月以降は空欄。3本の合計だけがフェンスとして公表されている
const FENCE={4:['14',-1],5:['11',1],6:['15',1]}; // その地域に入る向きを＋にする符号
const jst=new Date(Date.now()+9*3600e3),iso=d=>d.toISOString().slice(0,10);
// 日付が変わってすぐは点が少ないので、朝3時までは前の日を出す
const day=fromDay||iso(jst.getUTCHours()<3?new Date(jst-864e5):jst);
let dir=from;if(!dir){dir=fs.mkdtempSync(path.join(os.tmpdir(),'occto-'));execFileSync(process.execPath,[path.join(here,'occto.mjs'),day.replaceAll('-','/'),dir,[...Object.keys(LINES).filter(i=>!NONE.includes(i)).sort(),'11','14','15'].join()],{stdio:['ignore','inherit','inherit'],timeout:300e3})}
const num=s=>s===''||s==null?null:+s;
const read=id=>{const L=new TextDecoder('shift_jis').decode(fs.readFileSync(path.join(dir,id+'.csv'))).split(/\r?\n/).map(l=>l.split(','));if(L[0][13]!=='潮流実績')throw Error('列が変 '+id);const r=L.slice(1).filter(l=>l.length>=14);
 r.forEach((l,i)=>{const[h,m]=l[2].split(':').map(Number);if(h*60+m!==(i+1)*5)throw Error('時刻がずれている '+id+' '+l[2]);if(l[1].replaceAll('/','-')!==day)throw Error('日付が違う '+id+' '+l[1])});return{name:r[0][0],flow:r.map(l=>num(l[13])),fwd:r.map(l=>num(l[3])),rev:r.map(l=>num(l[4]))}};
const raw={};for(const id of[...Object.keys(LINES).filter(i=>!NONE.includes(i)),'11','14','15'])raw[id]=read(id);
// 全部の線に値がある最後の時刻まで。途中の欠けは直前の値でうめ、続けて30分を超えたら失敗にする
const n=Math.min(...Object.values(raw).map(x=>x.flow.findLastIndex(v=>v!=null)+1));if(n<12)throw Error('値が少なすぎる '+n);let gaps=0;
const fill=(a,id)=>{let run=0,p=a.find(v=>v!=null);return a.slice(0,n).map(v=>{if(v==null){gaps++;if(++run>6)throw Error('欠けが長い '+id);return p}if(!Number.isFinite(v)||Math.abs(v)>2e4)throw Error('値が変 '+id+' '+v);run=0;return p=v})};
const lines=Object.entries(LINES).sort().map(([id,[a,b]])=>{const x=raw[id];return x?{id,name:x.name,from:a,to:b,flow:fill(x.flow,id),capFwd:fill(x.fwd,id),capRev:fill(x.rev,id)}:{id,from:a,to:b,none:true,flow:Array(n).fill(0),capFwd:Array(n).fill(0),capRev:Array(n).fill(0)}});
const fence={};for(const a in FENCE)fence[a]=fill(raw[FENCE[a][0]].flow,FENCE[a][0]).map(v=>v*FENCE[a][1]);
const off=Math.max(...fence[4].map((v,i)=>Math.abs(v+fence[5][i]+fence[6][i])));if(off>600)throw Error('3地域の出入りがつり合わない '+off);
fs.writeFileSync(out,JSON.stringify({day,pub:true,live:true,unit:'MW',source:'電力広域的運営推進機関 系統情報サービス（加工）',fetched:new Date().toISOString(),gaps,areas:NAMES.map((name,i)=>({id:i+1,name,series:{}})),lines,fence}));
console.log(day,String(Math.floor(n/12)).padStart(2,'0')+':'+String(n%12*5).padStart(2,'0'),'まで','欠けをうめた点',gaps,'3地域のずれ 最大',Math.round(off)+'MW',fs.statSync(out).size+'バイト');
