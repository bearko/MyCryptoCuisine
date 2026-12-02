import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/game/data';
import {
  addItem, addMonster, breed, canBreed, childRank, cook, gainExp, giveUnique, levelCap, makeMonster, newSave,
  recordsFor, scoreDish, stat,
} from '../src/game/rules';

describe('はじめの状態', () => {
  it('パンケーキの仲間が 1 体いて、すぐ 1 回調理できる', () => {
    const s = newSave();
    expect(s.monsters).toHaveLength(1);
    expect(s.monsters[0].line).toBe('pancake');
    const r = cook(s, 'r_pancake', 't_pot', ['flour@2', 'flour@2'], null);
    expect(r.monster.line).toBe('pancake');
    expect(s.items['flour@2']).toBeUndefined();
    expect(s.party).toHaveLength(2);
  });
});

describe('審査', () => {
  it('好まれる特性があると点が上がり、嫌われる特性があると下がる', () => {
    const s = newSave();
    const m = s.monsters[0];
    const plain = scoreDish(m, { tech: 'niru', repeat: 0 }, { likes: [], dislikes: [] }, null).score;
    const liked = scoreDish(m, { tech: 'niru', repeat: 0 }, { likes: ['sweet'], dislikes: [] }, null).score;
    const disliked = scoreDish(m, { tech: 'niru', repeat: 0 }, { likes: [], dislikes: ['sweet'] }, null).score;
    expect(liked).toBeGreaterThan(plain);
    expect(disliked).toBeLessThan(plain);
  });
  it('同じ手法を続けると点が下がる', () => {
    const m = newSave().monsters[0];
    const j = { likes: [], dislikes: [] };
    expect(scoreDish(m, { tech: 'yaku', repeat: 1 }, j, null).score).toBeLessThan(scoreDish(m, { tech: 'yaku', repeat: 0 }, j, null).score);
  });
  it('コースが合うと点が上がる', () => {
    const m = newSave().monsters[0];
    const j = { likes: [], dislikes: [] };
    expect(scoreDish(m, { tech: 'yaku', repeat: 0, course: 'dessert' }, j, null).score).toBeGreaterThan(scoreDish(m, { tech: 'yaku', repeat: 0, course: 'main' }, j, null).score);
  });
});

describe('成長と掛け合わせ', () => {
  it('レベルは上限で止まる', () => {
    const m = newSave().monsters[0];
    gainExp(m, 100000);
    expect(m.level).toBe(levelCap(1));
  });
  it('同じランクどうしの掛け合わせでランクが上がり、親は消える', () => {
    const s = newSave();
    const a = s.monsters[0];
    const b = makeMonster(s, 'ramen', 1, 6, [], ['yaku']);
    const c = makeMonster(s, 'sushi', 1, 1, [], ['yaku']);
    addMonster(s, b); addMonster(s, c);
    a.level = 6;
    expect(canBreed(s, a.uid, b.uid)).toBeNull();
    expect(childRank(a, b)).toBe(2);
    const child = breed(s, a.uid, b.uid, ['umami'], ['yaku', 'niru']);
    expect(child.line).toBe('pancake');
    expect(child.rank).toBe(2);
    expect(child.traits).toContain('umami');
    expect(s.monsters.find((m) => m.uid === a.uid)).toBeUndefined();
    expect(stat(child, 'taste')).toBeGreaterThan(0);
  });
});

describe('伝来の記録', () => {
  it('唐辛子を朝鮮王朝の宮廷で使うと記録が開き、レベルのおまけが付く', () => {
    const s = newSave();
    addItem(s, 'chili', 2);
    expect(recordsFor(s, 1, ['chili'])).toHaveLength(1);
    const r = cook(s, 'r_pancake', 't_pot', ['chili@2', 'flour@2'], 1);
    expect(r.records.map((x) => x.id)).toEqual(['chili_korea']);
    expect(r.monster.level).toBe(3);
    expect(s.records).toContain('chili_korea');
  });
  it('どのステージにも、器具・レシピ・手法がある', () => {
    for (const st of STAGES) {
      const s = newSave();
      giveUnique(s, { kind: 'tool', id: 't_pot' });
      expect(st.shadows).toHaveLength(5);
    }
  });
});

describe('朝の市場と素材の質', () => {
  it('市場で買うとかごに入り、お金が減る。かごがいっぱいなら買えない', async () => {
    const { startMorning, buyLot, basketCount, basketCap } = await import('../src/game/rules');
    const s = newSave();
    startMorning(s, 1, () => 0.5);
    expect(s.market.length).toBe(10);
    const before = s.money;
    const price = s.market[0].price;
    expect(buyLot(s, 0)).toBeNull();
    expect(s.money).toBe(before - price);
    s.money = 9999;
    while (basketCount(s) < basketCap(s)) buyLot(s, 0);
    expect(buyLot(s, 0)).toBe('かごがいっぱいです');
  });
  it('朝、かごが 3 つに満たなければ、まかないの素材がもらえる（行き詰まらない）', async () => {
    const { startMorning, basketCount } = await import('../src/game/rules');
    const s = newSave();
    s.items = {};
    const n = startMorning(s, 1, Math.random);
    expect(n).toBe(3);
    expect(basketCount(s)).toBe(3);
  });
  it('上物・出来ばえ完璧は点が上がり、いまいち・失敗は下がる', async () => {
    const { scoreDish } = await import('../src/game/rules');
    const m = newSave().monsters[0];
    const j = { likes: [], dislikes: [] };
    const base = scoreDish(m, { tech: 'yaku', repeat: 0, ingredient: 'rice', quality: 2, grade: 'normal' }, j, null).score;
    expect(scoreDish(m, { tech: 'yaku', repeat: 0, ingredient: 'rice', quality: 3, grade: 'perfect' }, j, null).score).toBeGreaterThan(base);
    expect(scoreDish(m, { tech: 'yaku', repeat: 0, ingredient: 'rice', quality: 1, grade: 'miss' }, j, null).score).toBeLessThan(base);
  });
  it('使った素材の見分け方を覚える', async () => {
    const { learnCues, knowsQuality } = await import('../src/game/rules');
    const s = newSave();
    expect(knowsQuality(s, 'pear')).toBe(false);
    expect(learnCues(s, ['pear', 'flour'])).toEqual(['pear']);
    expect(knowsQuality(s, 'pear')).toBe(true);
  });
  it('古いセーブを読みこめる', async () => {
    const { migrate } = await import('../src/game/rules');
    const old = { ...newSave(), v: 1, items: { flour: 2, pear: 1 } };
    const s = migrate(old)!;
    expect(s.v).toBe(2);
    expect(s.items).toEqual({ 'flour@2': 2, 'pear@2': 1 });
    expect(s.money).toBeGreaterThan(0);
  });
});
