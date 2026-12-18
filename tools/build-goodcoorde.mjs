// 使い方: node tools/build-goodcoorde.mjs  → goodcoorde.html を作る
// データ: tools/goodcoorde-wiki.txt（atwiki「グッドコーデ」の表）と cards.js
import fs from 'node:fs';import vm from 'node:vm';
const x={window:{}};vm.runInNewContext(fs.readFileSync('cards.js','utf8'),x);
const cards=x.window.CARDS.filter(c=>c.series==='アイカツ！'&&c.name);
const nz=s=>s.normalize('NFKC').replace(/\s+/g,'').replace(/[ぺ]/g,'ペ').toLowerCase();
const bg=s=>{const a=nz(s),m=new Map();for(let i=0;i<a.length-1;i++){const g=a.slice(i,i+2);m.set(g,(m.get(g)||0)+1)}return m};
const dice=(a,b)=>{let i=0,n=0,m=0;for(const[,v]of a)n+=v;for(const[,v]of b)m+=v;for(const[g,v]of a)if(b.has(g))i+=Math.min(v,b.get(g));return n+m?2*i/(n+m):0};
for(const c of cards){c._n=nz(c.name);c._b=bg(c.name)}
const catOf=['トップス','ボトムス','シューズ'];
const rank={'プレミアムレア':0,'レア':1,'ノーマル':2};
const ALIAS={'フォーリッジブラウス':'フォーリッジトップス'}; // wikiの表記ゆれ
function pick(name0,cat,prefSets){
  const name=ALIAS[name0]||name0;const n=nz(name);let best=null;
  const cand=cards.filter(c=>!cat||c.category===cat||/ワンピ|ワンピース/.test(c.name)||(cat==='トップス'&&c.category==='トップス＆ボトムス')||c.category==='トップス＆ボトムス');
  const score=c=>{
    let s=c._n===n?1:dice(c._b,bg(name));
    if(s<0.8)return -1;
    const pi=prefSets.indexOf(c.set);
    s+= pi>=0?0.5-pi*0.01:0; if(c.set==='プロモーションカード')s-=0.3;
    s-=(rank[c.rarity]??3)*0.001; return s};
  for(const c of cand){const s=score(c);if(s>=0&&(!best||s>best.s))best={c,s}}
  return best&&best.c;
}
const secs=[];let cur=null;
for(const line of fs.readFileSync('tools/goodcoorde-wiki.txt','utf8').split('\n')){
  if(!line.trim())continue;
  if(line.startsWith('#')){cur={title:line.slice(1),rows:[]};secs.push(cur);continue}
  const p=line.split('/');const ap=p[p.length-2],ls=p[p.length-1];const body=p.slice(0,-2);
  const parts=[];for(let i=0;i<body.length;i+=2)parts.push({no:body[i],name:body[i+1]});
  // 1: トップス,ボトムス,シューズ / 2: ワンピ系+シューズ
  const cats=parts.length===3?['トップス','ボトムス','シューズ']:['トップス','シューズ'];
  parts.forEach((q,i)=>q.cat=cats[i]);
  cur.rows.push({parts,ap,ls});
}
const setsFor=(sec,q)=>{
  let m;if((m=sec.match(/^2014シリーズ第?(\d)弾$/)))return ['2014シリーズ第'+m[1]+'弾'];
  if(q.no)return ['第'+q.no+'弾'];
  return sec.match(/^(\d)弾$/)?['第'+sec[0]+'弾']:[];
};
let total=0,miss=[];
for(const s of secs)for(const r of s.rows)for(const q of r.parts){
  const pref=setsFor(s.title,q);
  const c=pick(q.name,q.cat,pref)||pick(q.name,null,pref);
  total++;q.card=c;if(!c)miss.push(s.title+' '+q.name);
}
console.error('parts',total,'unmatched',miss.length,miss);
// ---- アンコール版 ----
// アンコールのカードは名前がデータに無いので、画像に印刷された名前を読み取った対応表(tools/encore-names.json)を使う
const ENC=JSON.parse(fs.readFileSync('tools/encore-names.json','utf8'));
const encCards=x.window.CARDS.filter(c=>c.series.includes('アンコール')&&c.extra!=='パラレルカード');
const encBy=id=>encCards.find(c=>c.no.replace(' ','_')===id||c.img.includes('/'+id+'_'));
const encOf=name=>{const id=ENC[name.normalize('NFKC')]||ENC[name];return id&&encBy(id)};
const encRows=[];
for(const sx of secs)for(const r of sx.rows){const have=r.parts.map(q=>encOf(q.name));const n=have.filter(Boolean).length;if(n===r.parts.length)encRows.push({sec:sx.title,r,have,miss:0});else if(n===r.parts.length-1)encRows.push({sec:sx.title,r,have,miss:1});}
const esc=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const encPart=(q,c)=>c?`<figure><img src="${esc(c.img)}" loading="lazy" referrerpolicy="no-referrer" alt="${esc(q.name)}"><figcaption><b>${esc(q.name)}</b><span>${esc(c.no)}</span></figcaption></figure>`:`<figure class="lack"><img src="${esc(q.card?.img||'')}" loading="lazy" referrerpolicy="no-referrer" alt=""><figcaption><b>${esc(q.name)}</b><span>アンコール未登場</span></figcaption></figure>`;
const part=q=>q.card?`<figure><img src="${esc(q.card.img)}" loading="lazy" referrerpolicy="no-referrer" alt="${esc(q.name)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ng',textContent:'画像なし'}))"><figcaption><b>${esc(q.name)}</b><span>${esc(q.card.set.replace('プロモーションカード','プロモ'))} ${esc(q.card.no)}</span></figcaption></figure>`:`<figure><div class="ng">カード未登録</div><figcaption><b>${esc(q.name)}</b></figcaption></figure>`;
let n=0,m=0;
const encMark=[0,1].map(k=>{const rows=encRows.filter(e=>e.miss===k);return `<h2 id="e${k}">${k?'あと1枚で再現できるコーデ':'アンコールのカードだけで再現できるコーデ'}（${rows.length}コーデ）</h2>`+(k?'<p class="note">暗く表示している1枚だけ、アンコールにまだ無いカードです（元のカード画像）。</p>':'')+rows.map(e=>`<div class="c"><span class="no">${++m}</span>${e.r.parts.map((q,i)=>encPart(q,e.have[i])).join('')}<div class="st"><span class="sec">${esc(e.sec)}</span><br>AP合計<br><b>${esc(e.r.ap)}</b><br>ラッキースター ${esc(e.r.ls)}</div></div>`).join('')}).join('');
const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>アイカツ！ グッドコーデ一覧（2013〜2014）</title>
<style>
body{margin:0;background:#17121c;color:#f3eaf6;font:14px/1.5 system-ui,"Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif}
header{padding:14px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #3a2f44}
h1{font-size:18px;margin:0}header a{color:#ff7fb5}header button{margin-left:auto;background:#ff4f94;color:#fff;border:0;border-radius:8px;padding:6px 14px;cursor:pointer}
nav{padding:10px 20px;display:flex;gap:8px;flex-wrap:wrap}nav a{color:#f3eaf6;text-decoration:none;background:#2a2133;padding:4px 12px;border-radius:99px;font-size:13px}
main{padding:0 20px 40px}h2{font-size:17px;margin:28px 0 10px;border-left:4px solid #ff4f94;padding-left:10px}
.c{display:flex;gap:10px;align-items:flex-start;background:#221b2b;border-radius:10px;padding:10px;margin-bottom:10px;break-inside:avoid}
.no{min-width:22px;color:#a898b5;font-size:12px;padding-top:4px}
figure{margin:0;width:118px}figure img,.ng{width:118px;aspect-ratio:2/3;object-fit:contain;background:#120e17;border-radius:6px;display:block}
.ng{display:flex;align-items:center;justify-content:center;color:#8a7a97;font-size:12px;text-align:center}
figcaption{font-size:11.5px;line-height:1.35;margin-top:4px}figcaption b{display:block;font-weight:600;word-break:break-all}figcaption span{color:#a898b5}
.st{margin-left:auto;text-align:right;font-size:13px;white-space:nowrap}.st b{color:#ffb3d1;font-size:18px}
main[hidden],nav[hidden]{display:none}
.tabs{padding:10px 20px 0;display:flex;gap:8px}.tabs button{background:#2a2133;color:#f3eaf6;border:0;border-radius:8px;padding:6px 14px;cursor:pointer}.tabs button.on{background:#ff4f94;color:#fff}
.lack img{opacity:.35;filter:grayscale(.6)}.note{color:#a898b5;font-size:12.5px;margin:0 0 10px}.sec{color:#a898b5;font-size:12px}
@media print{body{background:#fff;color:#000}header button,nav{display:none}.c{background:#fff;border:1px solid #ccc}figure img,.ng{background:#f4f4f4}figcaption span,.no{color:#555}.st b{color:#c0306c}a{color:#000}}
</style></head><body>
<header><h1>アイカツ！ グッドコーデ一覧（2013〜2014）</h1><a href="./">← カードビューアに戻る</a><button onclick="print()">PDFにする（印刷）</button></header>
<div class="tabs"><button id="t0" class="on" onclick="tab(0)">元のカード（全部）</button><button id="t1" onclick="tab(1)">アンコール版</button></div>
<nav id="nav0">${secs.map((s,i)=>`<a href="#s${i}">${esc(s.title)}</a>`).join('')}</nav>
<main id="m1" hidden>${encMark}<p style="color:#8a7a97;font-size:12px">アンコールのカード名は画像の印刷文字から読み取って照合しています。</p></main>
<main id="m0">${secs.map((s,i)=>`<h2 id="s${i}">${esc(s.title)}（${s.rows.length}コーデ）</h2>`+s.rows.map(r=>`<div class="c"><span class="no">${++n}</span>${r.parts.map(part).join('')}<div class="st">AP合計<br><b>${esc(r.ap)}</b><br>ラッキースター ${esc(r.ls)}</div></div>`).join('')).join('')}</main>
<p style="padding:0 20px 30px;color:#8a7a97;font-size:12px">コーデ表: データカードダス アイカツ！wiki「グッドコーデ」より。画像は公式カードリストを参照しています。</p>
<script>function tab(i){document.getElementById('m0').hidden=!!i;document.getElementById('nav0').hidden=!!i;document.getElementById('m1').hidden=!i;document.getElementById('t0').className=i?'':'on';document.getElementById('t1').className=i?'on':'';scrollTo(0,0);try{history.replaceState(null,'',i?'#encore':'#')}catch(e){}}if(location.hash==='#encore')tab(1)</script>
</body></html>`;
fs.writeFileSync('goodcoorde.html',html);
