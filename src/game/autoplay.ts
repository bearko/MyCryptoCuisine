// 自動プレイ（バランスを測るためのもの。素直な遊び方をまねる）。
// 朝は市場で仕入れ、夜はかごの素材が尽きるまで一品勝負、ときどき英雄に挑む。

import { COURSES, INGREDIENTS, LINES, STAGES, TECHS, type Course, type Grade, type StageDef } from './data';
import {
  addMonster, basketCap, basketCount, bestTech, bossCourse, bossLoot, breed, buyBasic, buyLot, canBreed, canCook, cook,
  defaultChildTechs, defaultChildTraits, gainExp, giveUnique, itemKeys, judgeOf, knowsQuality, learnCues, levelCap,
  makeMonster, opponentGrade, opponentIngredient, parseKey, partyMonsters, recordsFor, rollLoot, rollWild, scoreDish,
  SCOUT_CHANCE, bestIngredient, shareExp, startMorning, startNight, stat, takeItem, teach, upgradeBasket, winExp,
  type Judge, type Monster, type Rng, type Save,
} from './rules';

const power = (m: Monster) => stat(m, 'taste') + stat(m, 'craft');

/** 人の腕前のばらつき（完璧 25%・上手 40%・ふつう 30%・失敗 5%） */
export function humanGrade(rnd: Rng): Grade {
  const r = rnd();
  return r < 0.25 ? 'perfect' : r < 0.65 ? 'good' : r < 0.95 ? 'normal' : 'miss';
}

/** 一品勝負（3 皿の合計）。皿ごとにかごの素材を 1 つ使う。勝てば true。 */
export function duel(save: Save, me: Monster, opp: Monster, stage: StageDef, rnd: Rng): boolean {
  const judge = judgeOf(stage);
  let a = 0, b = 0, lastA: string | null = null, lastB: string | null = null, repA = 0, repB = 0;
  const used: string[] = [];
  for (let r = 0; r < 3; r++) {
    const key = bestIngredient(save, judge);
    if (!key) break;
    takeItem(save, key);
    const { id, q } = parseKey(key);
    used.push(id);
    const ta: string = bestTech(me, judge, lastA, repA, undefined, id);
    repA = ta === lastA ? repA + 1 : 0; lastA = ta;
    const oi = opponentIngredient(stage, rnd);
    const tb = bestTech(opp, judge, lastB, repB, undefined, oi);
    repB = tb === lastB ? repB + 1 : 0; lastB = tb;
    a += scoreDish(me, { tech: ta, repeat: repA, ingredient: id, quality: q, grade: humanGrade(rnd) }, judge, rnd).score;
    b += scoreDish(opp, { tech: tb, repeat: repB, ingredient: oi, quality: 2, grade: opponentGrade(stage, rnd) }, judge, rnd).score;
  }
  learnCues(save, used);
  return a > b;
}

/** 3 体をコースに割りふる（コースの合う系統を優先）。 */
export function arrangeCourse(ms: Monster[]): Record<Course, Monster> {
  const courses = Object.keys(COURSES) as Course[];
  let best: Monster[] = ms;
  let bestV = -1;
  const perms = (xs: Monster[]): Monster[][] => xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
  for (const p of perms(ms)) {
    const v = p.reduce((s, m, i) => s + power(m) * (LINES[m.line].course === courses[i] ? 1.2 : 1), 0);
    if (v > bestV) { bestV = v; best = p; }
  }
  return { starter: best[0], main: best[1], dessert: best[2] };
}

export function bossFight(save: Save, stage: StageDef, rnd: Rng): boolean {
  const judge = judgeOf(stage);
  const mine = arrangeCourse(partyMonsters(save));
  const theirs = bossCourse(stage);
  let a = 0, b = 0;
  const used: string[] = [];
  for (const c of Object.keys(COURSES) as Course[]) {
    const m = mine[c];
    const key = bestIngredient(save, judge);
    let id: string | undefined;
    let q: 1 | 2 | 3 | undefined;
    if (key) { takeItem(save, key); ({ id, q } = parseKey(key)); used.push(id); }
    const tech = bestTech(m, judge, null, 0, c, id);
    a += scoreDish(m, { tech, repeat: 0, course: c, ingredient: id, quality: q, grade: humanGrade(rnd) }, judge, rnd).score;
    const bm = theirs[c];
    const oi = opponentIngredient(stage, rnd);
    b += scoreDish(bm, { tech: bestTech(bm, judge, null, 0, c, oi), repeat: 0, course: c, ingredient: oi, quality: 2, grade: opponentGrade(stage, rnd, true) }, judge, rnd).score;
  }
  learnCues(save, used);
  return a > b;
}

function tidyParty(save: Save) {
  save.party = [...save.monsters].sort((x, y) => power(y) - power(x)).slice(0, 3).map((m) => m.uid);
}

function teachAll(save: Save) {
  for (const m of save.monsters) {
    const known = [...save.techs].sort((x, y) => TECHS[y].power - TECHS[x].power);
    for (const t of known) {
      if (m.techs.includes(t)) continue;
      const worst = [...m.techs].sort((x, y) => TECHS[x].power - TECHS[y].power)[0];
      if (m.techs.length < 3 || TECHS[worst].power < TECHS[t].power) teach(save, m.uid, t, worst);
    }
  }
}

function tryCook(save: Save, stage: StageDef) {
  if (save.monsters.length >= 6 || basketCount(save) < 5) return;
  const tool = save.tools[save.tools.length - 1];
  const keys = itemKeys(save).flatMap((k) => Array(Math.min(2, save.items[k])).fill(k)).slice(0, 2);
  for (const r of [...save.recipes].reverse()) {
    if (!canCook(save, r, tool, keys)) { cook(save, r, tool, keys, stage.id); return; }
  }
}

function tryBreed(save: Save) {
  const capped = save.monsters.filter((m) => m.level >= levelCap(m.rank) - 3).sort((x, y) => power(y) - power(x));
  // 同じランクどうし（ランクが上がる）を先に、なければ何でも
  for (const same of [true, false]) {
    for (let i = 0; i < capped.length; i++) {
      for (let j = i + 1; j < capped.length; j++) {
        const a = capped[i], b = capped[j];
        if ((same && a.rank !== b.rank) || canBreed(save, a.uid, b.uid)) continue;
        if (!same && save.monsters.length < 5) continue;
        breed(save, a.uid, b.uid, defaultChildTraits(a, b), defaultChildTechs(a, b));
        return true;
      }
    }
  }
  return false;
}

function shop(save: Save, stage: StageDef) {
  const judge = judgeOf(stage);
  // 余裕があれば、かごを大きくする
  const next = [150, 400, 900][save.basketLv];
  if (next !== undefined && save.money > next * 1.6) upgradeBasket(save);
  const want = (i: number) => {
    const lot = save.market[i];
    const known = knowsQuality(save, lot.id);
    const t = INGREDIENTS[lot.id].trait;
    return (judge.likes.includes(t) ? 3 : 0) - (judge.dislikes.includes(t) ? 5 : 0) + (known ? (lot.q - 2) * 3 : 0) - lot.price / 10;
  };
  while (basketCount(save) < basketCap(save) && save.market.length) {
    let bi = -1, bv = -Infinity;
    for (let i = 0; i < save.market.length; i++) {
      const v = want(i);
      if (v > bv && save.market[i].price <= save.money) { bv = v; bi = i; }
    }
    if (bi < 0 || bv < -2) break;
    buyLot(save, bi);
  }
  // お金が尽きたら基本の素材で 3 皿分だけでも
  while (basketCount(save) < 3 && !buyBasic(save, 'salt')) { /* 救済 */ }
}

export interface AutoResult {
  cleared: number[];
  battles: number;
  days: number;
  perStage: number[];
}

export function autoplay(save: Save, rnd: Rng, maxBattles = 800): AutoResult {
  let battles = 0;
  const perStage: number[] = [];
  for (const stage of STAGES) {
    let n = 0, days = 0;
    while (!save.cleared.includes(stage.id) && battles < maxBattles && days < 200) {
      startMorning(save, stage.id, rnd);
      days++;
      shop(save, stage);
      tidyParty(save);
      tryCook(save, stage);
      tidyParty(save);
      startNight(save);
      // 2 晩に 1 回、英雄に挑む
      if (save.party.length >= 3 && basketCount(save) >= 3 && days % 2 === 0 && bossFight(save, stage, rnd)) {
        save.cleared.push(stage.id);
        const loot = bossLoot(save, stage);
        save.money += loot.money;
        loot.uniques.forEach((u) => giveUnique(save, u));
        partyMonsters(save).forEach((m) => gainExp(m, winExp(bossCourse(stage).main) * 2));
        break;
      }
      while (basketCount(save) >= 3 && battles < maxBattles) {
        tidyParty(save);
        const leader = partyMonsters(save)[0];
        const opp = rollWild(stage, rnd);
        battles++; n++;
        if (duel(save, leader, opp.monster, stage, rnd)) {
          save.wins++;
          shareExp(save, leader.uid, winExp(opp.monster));
          const loot = rollLoot(save, stage, opp.monster, rnd);
          save.money += loot.money;
          if (loot.unique) giveUnique(save, loot.unique);
          if (rnd() < SCOUT_CHANCE && save.monsters.length < 8) {
            const o = opp.monster;
            addMonster(save, makeMonster(save, o.line, o.rank, o.level, o.traits, o.techs));
          }
          recordsFor(save, stage.id, leader.techs).forEach((r) => save.records.push(r.id));
        }
        teachAll(save);
        while (tryBreed(save)) { /* 掛け合わせられるだけ */ }
      }
    }
    perStage.push(n);
    if (!save.cleared.includes(stage.id)) break;
  }
  return { cleared: save.cleared, battles, days: save.day, perStage };
}
