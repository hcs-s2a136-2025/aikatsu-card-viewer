// 使い方: node scripts/replace-cards.mjs <新しいcards.js> <今のcards.js>
//
// スクレイパーが出力した新しいデータを、安全確認をしてから cards.js に置き換える。
// - 取得に失敗して中身が大きく減っているときは、置き換えずにエラーで止める（既存データを守る）
// - カードの中身が変わっていなければ置き換えない（取得日時だけの無意味なコミットを防ぐ）
// - 追加・削除の件数を update-summary.txt に書く（コミットメッセージ用）
import fs from 'node:fs';
import vm from 'node:vm';

const ENC = 'アイカツ！アンコール（データカードダス）';
const setRank=s=>s==='1弾'?1:s==='2弾'?2:3;
function sortEncore(cards){
  const idx=[];cards.forEach((c,i)=>{if(c.series===ENC)idx.push(i)});
  const f=c=>(c.img||'').split('/').pop();
  const k=c=>{const m=(c.no||'').match(/^(E[12P])-?(\d+)/)||[];return [setRank(c.set),+(m[2]||0),/_p\d/.test(f(c))?1:0]};
  const s=idx.map(i=>cards[i]).sort((a,b)=>{const x=k(a),y=k(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]});
  const out=cards.slice();idx.forEach((i,n)=>out[i]=s[n]);return out;
}


const [newPath, curPath] = process.argv.slice(2);
if (!newPath || !curPath) {
  console.error('usage: node replace-cards.mjs <new cards.js> <current cards.js>');
  process.exit(2);
}

function load(path) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path, 'utf8'), ctx, { timeout: 10000 });
  const cards = ctx.window.CARDS;
  if (!Array.isArray(cards)) throw new Error(`${path}: window.CARDS が配列ではありません`);
  return cards;
}

const key = (c) => [c.series, c.set, c.no, c.img].join('|');
const countBy = (cards) => {
  const m = new Map();
  for (const c of cards) m.set(c.series, (m.get(c.series) || 0) + 1);
  return m;
};

let next;
try {
  next = load(newPath);
} catch (e) {
  console.error('新しいデータを読み込めませんでした:', e.message);
  process.exit(1);
}
const cur = fs.existsSync(curPath) ? load(curPath) : [];

// ---- 安全確認 ----
const problems = [];
if (next.length === 0) problems.push('新しいデータが0件です');
const bad = next.filter((c) => !c.no || !c.img).length;
if (bad > next.length * 0.02) problems.push(`番号か画像が空のカードが多すぎます（${bad} 件）`);
if (cur.length && next.length < cur.length * 0.95) {
  problems.push(`全体の件数が大きく減っています（${cur.length} → ${next.length}）`);
}
const curBy = countBy(cur);
const nextBy = countBy(next);
for (const [series, n] of curBy) {
  const m = nextBy.get(series) || 0;
  if (m < n * 0.9) problems.push(`「${series}」が大きく減っています（${n} → ${m}）。そのサイトの取得に失敗した可能性があります`);
}
if (problems.length) {
  console.error('安全確認で止めました。cards.js は変更していません。');
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}

// ---- 差分 ----
const curKeys = new Set(cur.map(key));
const nextKeys = new Set(next.map(key));
const added = next.filter((c) => !curKeys.has(key(c)));
const removed = cur.filter((c) => !nextKeys.has(key(c)));

// 中身の変更（同じカードの項目が変わった場合）も検出
const curByKey = new Map(cur.map((c) => [key(c), JSON.stringify(c)]));
const changed = next.filter((c) => curByKey.has(key(c)) && curByKey.get(key(c)) !== JSON.stringify(c));

if (!added.length && !removed.length && !changed.length && next.length === cur.length) {
  console.log('変更なし（cards.js はそのまま）');
  process.exit(0);
}

// アンコール(DCD)は 1弾→2弾→プロモ、番号順、パラレルは通常カードの直後に並べる
{
  const raw = fs.readFileSync(newPath, 'utf8');
  const sorted = sortEncore(next);
  const gen = raw.match(/window\.CARDS_GENERATED\s*=\s*"([^"]*)"/);
  const body = 'window.CARDS=[\n' + sorted.map((c) => JSON.stringify(c)).join(',\n') + '\n];\n' +
    (gen ? `window.CARDS_GENERATED="${gen[1]}";\n` : '');
  fs.writeFileSync(curPath, body);
}

const bySeries = (arr) => [...countBy(arr)].map(([s, n]) => `${s} +${n}`).join(', ');
const lines = [`追加 ${added.length} / 削除 ${removed.length} / 変更 ${changed.length}（合計 ${cur.length} → ${next.length} 枚）`];
if (added.length) lines.push('追加: ' + bySeries(added));
fs.writeFileSync('update-summary.txt', lines.join('\n') + '\n');
console.log(lines.join('\n'));
