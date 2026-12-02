import { describe, expect, it } from 'vitest';
import { autoplay } from '../src/game/autoplay';
import { newSave } from '../src/game/rules';

/** 再現できる乱数 */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('自動プレイ', () => {
  it('素直に遊べば 6 ステージを制覇できる', () => {
    const runs = 40;
    let clears = 0;
    const totals: number[] = [];
    const per: number[][] = [];
    const days: number[] = [];
    for (let s = 1; s <= runs; s++) {
      const r = autoplay(newSave(), mulberry32(s), 800);
      days.push(r.days);
      if (r.cleared.length === 6) { clears++; totals.push(r.battles); }
      per.push(r.perStage);
    }
    totals.sort((a, b) => a - b);
    const avgStage = [0, 1, 2, 3, 4, 5].map((i) => Math.round(per.reduce((s, p) => s + (p[i] ?? 0), 0) / runs));
    days.sort((a, b) => a - b);
    process.stdout.write(`clear ${clears}/${runs}, battles median ${totals[Math.floor(totals.length / 2)]}, days median ${days[Math.floor(days.length / 2)]}, per stage ${avgStage.join(' / ')}\n`);
    expect(clears).toBeGreaterThanOrEqual(runs * 0.9);
  });
});
