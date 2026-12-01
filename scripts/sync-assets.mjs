#!/usr/bin/env node
// My Crypto Heroes の素材データベース（https://github.com/bearko/mycryptoheroes）から
// ゲームで使うものだけを public/mch/ に写し、src/generated/catalog.json を作る。
//
//   node scripts/sync-assets.mjs
//
// 素材の場所：$MCH_ASSETS_DIR、なければ vendor/mycryptoheroes（Git サブモジュール）。
// サブモジュールが空なら、ここで取得を試みる（ビルド環境でサブモジュールが取られていない場合の保険）。

import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, process.env.MCH_ASSETS_DIR ?? 'vendor/mycryptoheroes');
const outPublic = join(root, 'public', 'mch');
const outCatalog = join(root, 'src', 'generated', 'catalog.json');

if (!existsSync(join(src, 'Data')) && !process.env.MCH_ASSETS_DIR) {
  console.log('[sync-assets] submodule is empty — fetching it');
  try {
    execSync('git submodule update --init --depth 1 vendor/mycryptoheroes', { cwd: root, stdio: 'inherit' });
  } catch {
    /* 下でエラーにする */
  }
}
if (!existsSync(join(src, 'Data'))) {
  console.error(`[sync-assets] asset database not found at ${src}`);
  console.error('Run `git submodule update --init` or set MCH_ASSETS_DIR.');
  process.exit(1);
}

const readJson = (p) => JSON.parse(readFileSync(join(src, p), 'utf8'));
let copied = 0;
/** 素材 DB のファイルを写して、サイトの根からの URL パスを返す。 */
function use(relPath) {
  const from = join(src, relPath);
  if (!existsSync(from)) throw new Error(`missing asset: ${relPath}`);
  const to = join(outPublic, relPath);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  copied += 1;
  return `mch/${relPath}`;
}

rmSync(outPublic, { recursive: true, force: true });

// ---------------------------------------------------------------- 料理（料理モンスターの系統ごと・レアリティ 1〜5）
const LINE_SERIES = { pancake: 129, ramen: 154, burger: 151, sushi: 157, bento: 142, cake: 176, sweets: 55 };
const exts = readJson('Data/Extensions/extensions.json');
const extById = new Map(exts.map((e) => [e.id, e]));
const dishes = {};
for (const [line, series] of Object.entries(LINE_SERIES)) {
  dishes[line] = [1, 2, 3, 4, 5].map((r) => {
    const id = r * 1000 + series;
    const e = extById.get(id);
    if (!e) throw new Error(`missing dish ${id}`);
    return { id, name: e.name.ja, img: use(e.image_file_path) };
  });
}

// ---------------------------------------------------------------- 素材の絵（マイクリにあるもの）
const ITEM_EXT = { pear: 1191, honey: 1137, tangerine: 1040, grape: 1043, apple: 1159, sage: 1044 };
const itemArt = {};
for (const [id, ext] of Object.entries(ITEM_EXT)) itemArt[id] = use(extById.get(ext).image_file_path);

// ---------------------------------------------------------------- ボスのヒーロー
const BOSS_HEROES = [1007, 2042, 3044, 4015, 4019, 5002];
const heroJson = readJson('Data/Heroes/heroes.json');
const heroes = {};
for (const id of BOSS_HEROES) {
  const h = heroJson.find((x) => x.id === id);
  if (!h) throw new Error(`missing hero ${id}`);
  heroes[id] = { id, name: h.name.ja, rarity: h.rarity.name, img: use(h.image_file_path) };
}

// ---------------------------------------------------------------- シャドーヒーロー（野生の料理人）
const SHADOWS = [
  'MCHウォーリアー', 'MCHアーティスト', '金太郎', 'イソップ', '一休',
  'コロンブス', 'マルコ・ポーロ', 'レオナルド・ダ・ビンチ', '黒髭', 'アン・ボニー',
  '織田信長', '豊臣秀吉', '伊達政宗', '明智光秀', '服部半蔵',
  '貂蝉', '虞美人', '孫尚香', '花木蘭', '太公望',
  'マゼラン', 'ダーウィン', 'メアリ・リード', 'ポカホンタス', 'ベンジャミン・フランクリン',
  'マリー・アントワネット', 'ジャンヌ・ダルク', 'ダルタニャン', 'モンテスキュー', 'パスカル',
];
const enemies = readJson('Data/Enemies/enemies.json');
const shadows = {};
for (const name of SHADOWS) {
  const e = enemies.find((x) => x.name.ja.trim() === `ゴースト・${name}` && x.image_exists !== false);
  if (!e) throw new Error(`missing shadow ${name}`);
  shadows[name] = use(e.image_file_path);
}

// ---------------------------------------------------------------- 背景と音
const BACKGROUNDS = { map: 2705, s1: 1001, s2: 1041, s3: 1038, s4: 1051, s5: 1056, s6: 1004 };
const backgrounds = {};
for (const [k, id] of Object.entries(BACKGROUNDS)) backgrounds[k] = use(`Image/Backgrounds/${id}.png`);
const audio = {
  map: use('Audio/BGM/land.mp3'),
  stage: use('Audio/BGM/pve.mp3'),
  battle: use('Audio/BGM/pvp.mp3'),
  boss: use('Audio/BGM/raid.mp3'),
  win: use('Audio/SE/Jingles/win.mp3'),
  lose: use('Audio/SE/Jingles/lose.mp3'),
  cook: use('Audio/SE/Battle/3_heal_resurrection.mp3'),
  get: use('Audio/SE/Actions/open_treasure.mp3'),
  hit: use('Audio/SE/Battle/4_buff.mp3'),
};

mkdirSync(dirname(outCatalog), { recursive: true });
writeFileSync(outCatalog, JSON.stringify({ dishes, itemArt, heroes, shadows, backgrounds, audio }, null, 1));
console.log(`[sync-assets] copied ${copied} files → public/mch, wrote src/generated/catalog.json`);
