// 自動プレイ（バランスを測るためのもの。素直な遊び方をまねる）。

import { COURSES, INGREDIENTS, LINES, STAGES, TECHS, type Course, type StageDef } from './data';
import {
  addMonster, bestTech, bossCourse, bossLoot, breed, canBreed, canCook, cook, defaultChildTechs, defaultChildTraits,
  gainExp, giveItem, giveUnique, judgeOf, levelCap, makeMonster, partyMonsters, recordsFor, rollLoot, rollWild,
  scoreDish, SCOUT_CHANCE, shareExp, stat, teach, winExp, type Monster, type Rng, type Save,
} from './rules';

const power = (m: Monster) => stat(m, 'taste') + stat(m, 'craft');

/** 一品勝負（3 回の審査の合計）。勝てば true。 */
export function duel(me: Monster, opp: Monster, stage: StageDef, rnd: Rng, pickTech?: (round: number, last: string | null, rep: number) => string) {
  const judge = judgeOf(stage);
  let a = 0, b = 0, lastA: string | null = null, lastB: string | null = null, repA = 0, repB = 0;
  for (let r = 0; r < 3; r++) {
    const ta: string = pickTech ? pickTech(r, lastA, repA) : bestTech(me, judge, lastA, repA);
    repA = ta === lastA ? repA + 1 : 0; lastA = ta;
    const tb = bestTech(opp, judge, lastB, repB);
    repB = tb === lastB ? repB + 1 : 0; lastB = tb;
    a += scoreDish(me, { tech: ta, repeat: repA }, judge, rnd).score;
    b += scoreDish(opp, { tech: tb, repeat: repB }, judge, rnd).score;
  }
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
  for (const c of Object.keys(COURSES) as Course[]) {
    const m = mine[c];
    const tech = bestTech(m, judge, null, 0, c);
    // 好まれる特性を足せる仕上げの素材があれば 1 つ使う
    const fin = Object.keys(save.items).find((i) => save.items[i] > 0 && judge.likes.includes(INGREDIENTS[i].trait) && !m.traits.includes(INGREDIENTS[i].trait) && TECHS[tech].trait !== INGREDIENTS[i].trait);
    if (fin) save.items[fin] -= 1;
    a += scoreDish(m, { tech, repeat: 0, course: c, finish: fin }, judge, rnd).score;
    const bm = theirs[c];
    b += scoreDish(bm, { tech: bestTech(bm, judge, null, 0, c), repeat: 0, course: c }, judge, rnd).score;
  }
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
  if (save.monsters.length >= 6) return;
  const tool = save.tools[save.tools.length - 1];
  for (const r of [...save.recipes].reverse()) {
    const have = Object.keys(save.items).filter((i) => save.items[i] > 0);
    const ings = have.flatMap((i) => Array(Math.min(2, save.items[i])).fill(i)).slice(0, 2);
    if (!canCook(save, r, tool, ings)) { cook(save, r, tool, ings, stage.id); return; }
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

export interface AutoResult {
  cleared: number[];
  battles: number;
  perStage: number[];
}

export function autoplay(save: Save, rnd: Rng, maxBattles = 600): AutoResult {
  let battles = 0;
  const perStage: number[] = [];
  for (const stage of STAGES) {
    let n = 0;
    while (!save.cleared.includes(stage.id) && battles < maxBattles) {
      tidyParty(save);
      const leader = partyMonsters(save)[0];
      const opp = rollWild(stage, rnd);
      battles++; n++;
      if (duel(leader, opp.monster, stage, rnd)) {
        save.wins++;
        shareExp(save, leader.uid, winExp(opp.monster));
        const loot = rollLoot(save, stage, rnd);
        loot.items.forEach((i) => giveItem(save, i));
        if (loot.unique) giveUnique(save, loot.unique);
        if (rnd() < SCOUT_CHANCE && save.monsters.length < 8) {
          const o = opp.monster;
          addMonster(save, makeMonster(save, o.line, o.rank, o.level, o.traits, o.techs));
        }
        // 戦ったステージで使った手法の記録
        recordsFor(save, stage.id, leader.techs).forEach((r) => save.records.push(r.id));
      }
      teachAll(save);
      tryCook(save, stage);
      while (tryBreed(save)) { /* 掛け合わせられるだけ */ }
      tidyParty(save);
      if (save.party.length >= 3 && n % 4 === 0) {
        if (bossFight(save, stage, rnd)) {
          save.cleared.push(stage.id);
          const loot = bossLoot(save, stage, rnd);
          loot.items.forEach((i) => giveItem(save, i));
          loot.uniques.forEach((u) => giveUnique(save, u));
          partyMonsters(save).forEach((m) => gainExp(m, winExp(bossCourse(stage).main)));
        }
      }
    }
    perStage.push(n);
    if (!save.cleared.includes(stage.id)) break;
  }
  return { cleared: save.cleared, battles, perStage };
}

export { addMonster };
