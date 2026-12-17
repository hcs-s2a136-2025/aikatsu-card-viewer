# cards.js の自動更新（GitHub Actions）セットアップ

毎日1回、GitHub のサーバーが公式カードリストを取得し直して `cards.js` を更新し、変更があればコミットする仕組み。

## 入っているもの

```
.github/workflows/update-cards.yml   毎日 04:17(JST) と手動実行で動くワークフロー
scripts/replace-cards.mjs            取得結果の安全確認 + cards.js の置き換え
```

## 手順（手元のリポジトリフォルダで）

1. この zip の `.github` と `scripts` を、リポジトリ（aikatsu-card-viewer）の直下にコピーする。
2. 今 `cards.js` を作っている **自分のスクレイパー（Javaプロジェクト）** を `scraper/` フォルダに入れる。
   - 入れるのは `pom.xml` と `src/`（`target/` は不要）。
   - `--all --out <ファイル名>` で動くこと（動かない場合は下の「ワークフローの前提」を見る）。
3. commit して push する。
4. GitHub のリポジトリで Settings → Actions → General → Workflow permissions を
   **Read and write permissions** にして Save。
5. Actions タブ →「カードデータ自動更新」→ Run workflow で1回動かして、緑のチェックになるか確認する。

## scraper/ がまだ無いとき

`scraper/pom.xml` が無い間は、ワークフローは何もせず「スキップ」で正常終了する（失敗メールは届かない）。
`scraper/` を入れて push すると、次の定期実行から自動更新が始まる。

## ワークフローの前提

- `scraper/` で `mvn -q compile exec:java -Dexec.args="--all --out <出力先>"` が通ること。
  スクレイパーのオプションが違うなら `update-cards.yml` の `SCRAPER_ARGS` と、
  「スクレイパーを実行」の行を書き換える。
- 取得結果が `window.CARDS=[...]` の形式の `cards.js` になること（今の `cards.js` と同じ形）。
- `charas.js` は触らない（手で管理しているものはそのまま残る）。

## 安全装置（replace-cards.mjs）

次のどれかに当てはまると、`cards.js` を置き換えずにワークフローを失敗させる（GitHub からメールが届く）。

- 新しいデータが0件、または全体で5%以上減っている
- シリーズごとに見て、どれかが10%以上減っている（1サイトだけ取得に失敗したときに気づける）
- 番号や画像が空のカードが2%を超えている

カードの中身が変わっていなければ、コミットもしない（取得日時だけの更新は作らない）。

## 気をつけること

- GitHub のサーバーからカードサイトへ接続できない（403 など）場合は、Actions のログにエラーが出る。
  そのときは、自分のPCのタスクスケジューラ（Windows）などで定期実行する形に切り替える。
- 公開リポジトリでは、60日間リポジトリの動きがないと GitHub が定期実行を止める。
  カードが増えたときは自動コミットされるので普通は大丈夫だが、止まったら Actions タブから再開できる。
- 公式サイトに負荷をかけないよう、1日1回にしている。頻度を上げすぎないこと。

## VS Code の Claude に貼る指示

```
このリポジトリ（aikatsu-card-viewer）に、cards.js の自動更新を入れたい。
同梱の SETUP.md の手順どおりに進めて。

- .github/workflows/update-cards.yml と scripts/replace-cards.mjs をリポジトリ直下に置く
- 今 cards.js を作っている自分のJavaスクレイパー（pom.xml と src/）を scraper/ にコピーする（target/ は除く）
- scraper/ で `mvn -q compile exec:java -Dexec.args="--all --out ../cards.new.js"` が通るか、
  ローカルで確認する。オプションが違うなら update-cards.yml の SCRAPER_ARGS と実行行を合わせる
- ローカルで作った cards.new.js を `node scripts/replace-cards.mjs cards.new.js cards.js` で
  取り込んで、安全確認が通ることを確かめる
- 問題なければ commit して push する（cards.new.js と update-summary.txt はコミットしない）
- 最後に、GitHub の Settings → Actions → General で Workflow permissions を
  Read and write にする手順と、Actions タブから手動実行する手順を教えて
```
