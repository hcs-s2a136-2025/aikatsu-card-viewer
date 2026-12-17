# scraper/

ここに、`cards.js` を作っているJavaプロジェクト（`pom.xml` と `src/`）を入れてください。
GitHub Actions（`.github/workflows/update-cards.yml`）がこのフォルダで
`mvn -q compile exec:java -Dexec.args="--all --out <出力先>"` を実行して、`cards.js` を毎日更新します。

手順は `docs/auto-update.md` を見てください。
