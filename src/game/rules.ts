// ゲームのルール（純粋な関数。画面からも自動プレイのテストからも使う）。

import {
  COURSES, INGREDIENTS, LINES, RANK_MULT, RECIPES, RECORDS, START, STAGES, TECHS, TOOLS,
  type Course, type LineId, type RecordDef, type StageDef, type StageId, type TraitId,
} from './data';

export type Rng = () => number;

export interface Monster {
  uid: number;
  line: LineId;
  rank: number;
  level: number;
  exp: number;
  traits: TraitId[];
  techs: string[];
  /** 掛け合わせで受けついだ素質（能力 +%） */
  bonus: number;
}

export interface Save {
  v: 1;
  monsters: Monster[];
  /** 連れていく仲間（最大 3。先頭が一品勝負に出る） */
  party: number[];
  items: Record<string, number>;
  tools: string[];
  recipes: string[];
  /** 覚えている調理手法（仲間に教えられる） */
  techs: string[];
  records: string[];
  /** 図鑑：仲間にしたことのある「系統:ランク」と、手に入れたことのある素材 */
  dex: string[];
  seenItems: string[];
  cleared: number[];
  wins: number;
  nextUid: number;
}

export const MAX_TRAITS = 3;
export const MAX_TECHS = 3;
export const MAX_PARTY = 3;
export const BREED_LEVEL = 4;

// ---------------------------------------------------------------- 料理モンスター

export const levelCap = (rank: number) => 5 + 5 * rank;
export const expNeed = (level: number) => 4 + 4 * level;

export function stat(m: Monster, key: 'taste' | 'craft' | 'speed'): number {
  const base = LINES[m.line][key];
  return Math.round(base * RANK_MULT[m.rank - 1] * (1 + 0.09 * (m.level - 1)) * (1 + m.bonus / 100));
}

export function makeMonster(save: Save, line: LineId, rank: number, level: number, traits: TraitId[], techs: string[], bonus = 0): Monster {
  const m: Monster = {
    uid: save.nextUid++,
    line, rank, level: Math.min(level, levelCap(rank)), exp: 0,
    traits: uniq([LINES[line].native[0], ...traits]).slice(0, MAX_TRAITS),
    techs: uniq(techs).slice(0, MAX_TECHS),
    bonus,
  };
  return m;
}

/** 仲間に加える（図鑑にも記録し、空きがあれば連れていく）。 */
export function addMonster(save: Save, m: Monster) {
  save.monsters.push(m);
  const key = `${m.line}:${m.rank}`;
  if (!save.dex.includes(key)) save.dex.push(key);
  if (save.party.length < MAX_PARTY) save.party.push(m.uid);
}

export function newSave(): Save {
  const save: Save = {
    v: 1, monsters: [], party: [], items: { ...START.items }, tools: [...START.tools], recipes: [...START.recipes],
    techs: [...START.techs], records: [], dex: [], seenItems: Object.keys(START.items), cleared: [], wins: 0, nextUid: 1,
  };
  addMonster(save, makeMonster(save, START.line, 1, START.level, START.traits, START.techs));
  return save;
}

export const monsterById = (save: Save, uid: number) => save.monsters.find((m) => m.uid === uid);
export const partyMonsters = (save: Save) => save.party.map((u) => monsterById(save, u)).filter((m): m is Monster => !!m);

/** 経験値を足してレベルを上げる。上がったレベルの数を返す。 */
export function gainExp(m: Monster, exp: number): number {
  let ups = 0;
  m.exp += exp;
  while (m.level < levelCap(m.rank) && m.exp >= expNeed(m.level)) {
    m.exp -= expNeed(m.level);
    m.level += 1;
    ups += 1;
  }
  if (m.level >= levelCap(m.rank)) m.exp = 0;
  return ups;
}

// ---------------------------------------------------------------- 審査

export interface Judge {
  likes: TraitId[];
  dislikes: TraitId[];
}

export interface DishPlay {
  tech: string;
  /** 同じ手法を続けた回数（審査員は同じ手に飽きる） */
  repeat: number;
  course?: Course;
  /** 仕上げに使う素材 */
  finish?: string;
}

export interface DishScore {
  score: number;
  hits: TraitId[];
  misses: TraitId[];
  courseMatch: boolean;
}

export function traitsOfPlay(m: Monster, play: DishPlay): TraitId[] {
  const t = new Set<TraitId>(m.traits);
  t.add(TECHS[play.tech].trait);
  if (play.finish) t.add(INGREDIENTS[play.finish].trait);
  return [...t];
}

export function scoreDish(m: Monster, play: DishPlay, judge: Judge, rnd: Rng | null): DishScore {
  const tech = TECHS[play.tech];
  const traits = traitsOfPlay(m, play);
  const hits = traits.filter((t) => judge.likes.includes(t));
  const misses = traits.filter((t) => judge.dislikes.includes(t));
  let mult = 1 + 0.3 * hits.length - 0.25 * misses.length;
  mult *= Math.pow(0.8, play.repeat);
  const courseMatch = !!play.course && LINES[m.line].course === play.course;
  if (courseMatch) mult *= 1.2;
  if (play.finish) mult *= 1.1;
  const r = rnd ? 0.9 + rnd() * 0.2 : 1;
  const score = Math.max(1, Math.round(stat(m, tech.stat) * tech.power * mult * r));
  return { score, hits, misses, courseMatch };
}

/** 相手（野生の料理人とボス）の手：期待値がいちばん高い手法を選ぶ。 */
export function bestTech(m: Monster, judge: Judge, last: string | null, repeat: number, course?: Course): string {
  let best = m.techs[0];
  let bestScore = -1;
  for (const t of m.techs) {
    const s = scoreDish(m, { tech: t, repeat: t === last ? repeat + 1 : 0, course }, judge, null).score;
    if (s > bestScore) { bestScore = s; best = t; }
  }
  return best;
}

// ---------------------------------------------------------------- 野生の料理人とボス

export interface Opponent {
  shadow: string;
  monster: Monster;
}

const pick = <T>(rnd: Rng, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const between = (rnd: Rng, [a, b]: [number, number]) => a + Math.floor(rnd() * (b - a + 1));

/** ステージで覚えられる手法（相手の料理モンスターが使う）。 */
function stageTechs(stage: StageDef): string[] {
  return ['yaku', 'niru', ...Object.values(TECHS).filter((t) => t.stage === stage.id).map((t) => t.id)];
}

/** 相手の料理モンスター（一時的なもの。仲間にするときは makeMonster で作り直す）。 */
function tempMonster(line: LineId, rank: number, level: number, traits: TraitId[], techs: string[]): Monster {
  return {
    uid: -1, line, rank, level: Math.min(level, levelCap(rank)), exp: 0,
    traits: uniq([LINES[line].native[0], ...traits]).slice(0, MAX_TRAITS), techs: uniq(techs).slice(0, MAX_TECHS), bonus: 0,
  };
}

export function rollWild(stage: StageDef, rnd: Rng): Opponent {
  const line = pick(rnd, stage.pool);
  const rank = between(rnd, stage.wildRank);
  const level = between(rnd, stage.wildLevel);
  const extra: TraitId[] = [LINES[line].native[1]];
  if (rnd() < 0.3) extra.unshift(pick(rnd, stage.likes));
  const techs = stageTechs(stage);
  const own = [pick(rnd, techs.slice(0, 2)), ...techs.slice(2).filter(() => rnd() < 0.6)];
  return { shadow: pick(rnd, stage.shadows), monster: tempMonster(line, rank, level, extra, own) };
}

/** ボスのコース（前菜・メイン・デザートの 3 品）。 */
export function bossCourse(stage: StageDef): Record<Course, Monster> {
  const techs = stageTechs(stage);
  const byCourse = (c: Course): LineId => {
    const inPool = stage.pool.find((l) => LINES[l].course === c);
    return inPool ?? (Object.values(LINES).find((l) => l.course === c)!.id);
  };
  // 序盤のボスは好まれる特性を 1 つだけ、中盤からは 2 つ持つ
  const likes = stage.id <= 2 ? [stage.likes[0]] : [stage.likes[0], stage.likes[1]];
  const mk = (c: Course): Monster => tempMonster(byCourse(c), stage.boss.rank, stage.boss.level, likes, techs.slice(-3));
  return { starter: mk('starter'), main: mk('main'), dessert: mk('dessert') };
}

export const judgeOf = (stage: StageDef): Judge => ({ likes: stage.likes, dislikes: stage.dislikes });

// ---------------------------------------------------------------- 戦利品

export type Unique = { kind: 'tool' | 'recipe' | 'tech'; id: string };

export function stageUniques(stage: StageDef): Unique[] {
  return [
    ...Object.values(TOOLS).filter((t) => t.stage === stage.id).map((t) => ({ kind: 'tool' as const, id: t.id })),
    ...Object.values(RECIPES).filter((r) => r.stage === stage.id).map((r) => ({ kind: 'recipe' as const, id: r.id })),
    ...Object.values(TECHS).filter((t) => t.stage === stage.id).map((t) => ({ kind: 'tech' as const, id: t.id })),
  ];
}

export function hasUnique(save: Save, u: Unique): boolean {
  if (u.kind === 'tool') return save.tools.includes(u.id);
  if (u.kind === 'recipe') return save.recipes.includes(u.id);
  return save.techs.includes(u.id);
}

export function giveUnique(save: Save, u: Unique) {
  const list = u.kind === 'tool' ? save.tools : u.kind === 'recipe' ? save.recipes : save.techs;
  if (!list.includes(u.id)) list.push(u.id);
}

export function giveItem(save: Save, id: string, n = 1) {
  save.items[id] = (save.items[id] ?? 0) + n;
  if (!save.seenItems.includes(id)) save.seenItems.push(id);
}

function rollIngredient(stage: StageDef, rnd: Rng): string {
  const bag: string[] = [];
  for (const i of Object.values(INGREDIENTS)) {
    const w = i.stage === stage.id ? 3 : i.stage === 0 ? 1 : 0;
    for (let k = 0; k < w; k++) bag.push(i.id);
  }
  return pick(rnd, bag);
}

export interface Loot {
  items: string[];
  unique: Unique | null;
}

export function rollLoot(save: Save, stage: StageDef, rnd: Rng): Loot {
  const items = [rollIngredient(stage, rnd)];
  if (rnd() < 0.5) items.push(rollIngredient(stage, rnd));
  const missing = stageUniques(stage).filter((u) => !hasUnique(save, u));
  const unique = missing.length && rnd() < 0.35 ? pick(rnd, missing) : null;
  return { items, unique };
}

export function bossLoot(save: Save, stage: StageDef, rnd: Rng): Loot & { uniques: Unique[] } {
  const items = [rollIngredient(stage, rnd), rollIngredient(stage, rnd), rollIngredient(stage, rnd)];
  const uniques = stageUniques(stage).filter((u) => !hasUnique(save, u));
  return { items, unique: null, uniques };
}

export const SCOUT_CHANCE = 0.35;

/** 一品勝負に勝ったときの経験値。 */
export const winExp = (opp: Monster) => 5 + Math.round(opp.level * 2.5 * RANK_MULT[opp.rank - 1]);
/** 一品勝負に出なかった連れの仲間がもらう割合 */
export const SHARE_EXP = 0.5;

/** 勝負に出た仲間に経験値、連れのほかの仲間にその半分。上がったレベルを uid ごとに返す。 */
export function shareExp(save: Save, fighter: number, exp: number): Record<number, number> {
  const ups: Record<number, number> = {};
  for (const m of partyMonsters(save)) {
    const u = gainExp(m, m.uid === fighter ? exp : Math.round(exp * SHARE_EXP));
    if (u) ups[m.uid] = u;
  }
  return ups;
}

// ---------------------------------------------------------------- 伝来の記録

/** 素材・手法を、その土地（ステージ）で使ったときに開く記録。 */
export function recordsFor(save: Save, at: StageId, used: string[]): RecordDef[] {
  return RECORDS.filter((r) => r.at === at && used.includes(r.from) && !save.records.includes(r.id));
}

// ---------------------------------------------------------------- 調理

export interface CookResult {
  monster: Monster;
  records: RecordDef[];
}

export function canCook(save: Save, recipe: string, tool: string, ings: string[]): string | null {
  if (!save.recipes.includes(recipe)) return 'レシピがありません';
  if (!save.tools.includes(tool)) return '調理器具がありません';
  if (ings.length !== 2) return '素材を 2 つ選んでください';
  const need: Record<string, number> = {};
  for (const i of ings) need[i] = (need[i] ?? 0) + 1;
  for (const [i, n] of Object.entries(need)) if ((save.items[i] ?? 0) < n) return '素材が足りません';
  return null;
}

export function cook(save: Save, recipe: string, tool: string, ings: string[], at: StageId | null): CookResult {
  const err = canCook(save, recipe, tool, ings);
  if (err) throw new Error(err);
  for (const i of ings) save.items[i] -= 1;
  const line = RECIPES[recipe].line;
  const traits = uniq([...ings.map((i) => INGREDIENTS[i].trait), TOOLS[tool].trait]);
  const records = at ? recordsFor(save, at, ings) : [];
  for (const r of records) save.records.push(r.id);
  const m = makeMonster(save, line, 1, 1 + records.length * 2, traits, START.techs);
  addMonster(save, m);
  return { monster: m, records };
}

// ---------------------------------------------------------------- 掛け合わせ

export function childRank(a: Monster, b: Monster): number {
  return a.rank === b.rank ? Math.min(5, a.rank + 1) : Math.max(a.rank, b.rank);
}

export function childBonus(a: Monster, b: Monster): number {
  return Math.min(60, Math.round((a.level + b.level) * 1.5 + (a.bonus + b.bonus) / 4));
}

export function canBreed(save: Save, a: number, b: number): string | null {
  if (a === b) return '別の 2 体を選んでください';
  const ma = monsterById(save, a);
  const mb = monsterById(save, b);
  if (!ma || !mb) return '選び直してください';
  if (save.monsters.length < 3) return '仲間が 3 体以上いるときだけ掛け合わせられます';
  if (ma.level < BREED_LEVEL || mb.level < BREED_LEVEL) return `どちらもレベル ${BREED_LEVEL} 以上が必要です`;
  return null;
}

/** a が主（系統を受けつぐ親）。traits・techs は子に渡すものを親の分から選ぶ。 */
export function breed(save: Save, a: number, b: number, traits: TraitId[], techs: string[]): Monster {
  const err = canBreed(save, a, b);
  if (err) throw new Error(err);
  const ma = monsterById(save, a)!;
  const mb = monsterById(save, b)!;
  const okTraits = traits.filter((t) => ma.traits.includes(t) || mb.traits.includes(t));
  const okTechs = techs.filter((t) => ma.techs.includes(t) || mb.techs.includes(t));
  save.monsters = save.monsters.filter((m) => m.uid !== a && m.uid !== b);
  const wasLeader = save.party[0] === a || save.party[0] === b;
  save.party = save.party.filter((u) => u !== a && u !== b);
  const child = makeMonster(save, ma.line, childRank(ma, mb), 1, okTraits, okTechs.length ? okTechs : START.techs, childBonus(ma, mb));
  addMonster(save, child);
  if (wasLeader) save.party = [child.uid, ...save.party.filter((u) => u !== child.uid)];
  return child;
}

export function defaultChildTraits(a: Monster, b: Monster, judge?: Judge): TraitId[] {
  const all = uniq([...a.traits, ...b.traits]).filter((t) => t !== LINES[a.line].native[0]);
  const scoreT = (t: TraitId) => (judge?.likes.includes(t) ? 2 : 0) - (judge?.dislikes.includes(t) ? 3 : 0);
  return all.sort((x, y) => scoreT(y) - scoreT(x)).slice(0, MAX_TRAITS - 1);
}

export function defaultChildTechs(a: Monster, b: Monster): string[] {
  return uniq([...a.techs, ...b.techs]).sort((x, y) => TECHS[y].power - TECHS[x].power).slice(0, MAX_TECHS);
}

// ---------------------------------------------------------------- 手法を教える

export function teach(save: Save, uid: number, tech: string, replace?: string) {
  const m = monsterById(save, uid);
  if (!m || !save.techs.includes(tech) || m.techs.includes(tech)) return;
  if (m.techs.length < MAX_TECHS) m.techs.push(tech);
  else if (replace && m.techs.includes(replace)) m.techs[m.techs.indexOf(replace)] = tech;
}

// ---------------------------------------------------------------- 進み

export const allCleared = (save: Save) => STAGES.every((s) => save.cleared.includes(s.id));
export const courseName = (c: Course) => COURSES[c];

export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}
