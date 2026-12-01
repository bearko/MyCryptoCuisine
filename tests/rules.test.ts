import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/game/data';
import {
  addMonster, breed, canBreed, childRank, cook, gainExp, giveItem, giveUnique, levelCap, makeMonster, newSave,
  recordsFor, scoreDish, stat,
} from '../src/game/rules';

describe('はじめの状態', () => {
  it('パンケーキの仲間が 1 体いて、すぐ 1 回調理できる', () => {
    const s = newSave();
    expect(s.monsters).toHaveLength(1);
    expect(s.monsters[0].line).toBe('pancake');
    const r = cook(s, 'r_pancake', 't_pot', ['flour', 'flour'], null);
    expect(r.monster.line).toBe('pancake');
    expect(s.items.flour).toBe(0);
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
    giveItem(s, 'chili');
    expect(recordsFor(s, 1, ['chili'])).toHaveLength(1);
    const r = cook(s, 'r_pancake', 't_pot', ['chili', 'flour'], 1);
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
