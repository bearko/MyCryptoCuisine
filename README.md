# My Crypto Cuisine

料理の精霊（料理モンスター）を育てて掛け合わせ、時代と国をめぐって英雄たちとコース料理で勝負するブラウザゲームです。
My Crypto Heroes の非公式二次創作（無料・非営利）です。

## 遊び方

- **世界地図**から、6 つのステージ（国×時代）を好きな順にめぐります。
- **朝は市場**で素材を仕入れます。同じ素材でも上物・並・いまいちがあり、見分け方を覚えるほど目利きが上手くなります。かごに入る分だけ買えます。
- **夜は屋台**で、野生の料理人（影になったヒーロー）と**一品勝負**。1 皿ごとに素材を 1 つ使い、調理手法を選んで、その手法の操作（焼く・煮る・和える・発酵など）で仕上げます。審査は**その土地の舌**（好きな特性・苦手な特性）で決まります。
- 勝つと**賞金**と、ときどき**調理器具・レシピ・調理手法**が手に入り、相手の料理が仲間になることもあります。賞金で翌朝の仕入れをし、かごを大きくします。
- **台所**では、料理モンスターを作る（調理）、2 体から新しい 1 体を生む（掛け合わせ）、仲間に調理手法を教える、ができます。
- 仲間が 3 体そろったら、ステージの**英雄（ボス）**に**コース料理対決**（前菜・メイン・デザート）を挑みます。
- 別の土地の素材や手法をその土地で使うと、**伝来の記録**が図鑑に残ります。

## 開発

```sh
git clone --recurse-submodules https://github.com/bearko/MyCryptoCuisine
npm install
npm run dev
npm test        # ルールのテストと、自動プレイで 6 ステージを制覇できるかの確認
npm run build
```

素材は [bearko/mycryptoheroes](https://github.com/bearko/mycryptoheroes) をサブモジュール（`vendor/mycryptoheroes`）として読み込み、
`scripts/sync-assets.mjs` が使うものだけを `public/mch/` に写します。
料理モンスターの絵（`public/monsters/`）と素材・器具の絵（`public/items/`）は PixelLab で生成したものです。

## 公開（Cloudflare）

Cloudflare Workers の静的配信です（`wrangler.jsonc`、`dist/` を配信）。
Workers Builds でこのリポジトリをつなぎ、ビルドコマンド `npm run build`、デプロイコマンド `npx wrangler deploy` を設定します。
サブモジュールが取得されていない場合は、ビルドの最初（`scripts/sync-assets.mjs`）で取得します。

## ライセンス

ソースコードと文書は MIT。My Crypto Heroes の画像・BGM・効果音と、生成した絵は対象外です（[LICENSE](LICENSE)）。
