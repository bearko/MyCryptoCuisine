// 夜の一品勝負（野生の料理人＝シャドーヒーロー）。1 皿ごとに、かごの素材を 1 つ使い、手法の操作で仕上げる。

import { GRADES, INGREDIENTS, LINES, QUALITY, RECIPES, stageOf, TECHS, TOOLS, TRAITS, type Grade, type StageDef } from '../../game/data';
import {
  addMonster, basketCount, bestIngredient, bestTech, giveUnique, itemKeys, judgeOf, knowsQuality, learnCues, makeMonster, opponentGrade,
  opponentIngredient, parseKey, partyMonsters, recordsFor, rollLoot, rollWild, scoreDish, SCOUT_CHANCE, shareExp, takeItem,
  winExp, type Monster, type Opponent, type Save, type Unique,
} from '../../game/rules';
import { itemTile, monsterCard, monsterName, register, techLabel, topBar, traitChip, traitChips, type App } from '../app';
import { dishImg, itemImg, monsterImg, shadowImg } from '../assets';
import { playBgm, se } from '../audio';
import { autoCook, isPlayable, runCooking, setAutoCook } from '../cooking';
import { h, img, modal, mount, wait } from '../dom';

export function uniqueView(u: Unique) {
  if (u.kind === 'tool') {
    const t = TOOLS[u.id];
    return h('div', { class: 'got' }, img(`items/${t.id}.png`, 'px'), h('div', null, h('b', null, `調理器具「${t.name}」`), t.tip ? h('p', null, t.tip) : null));
  }
  if (u.kind === 'recipe') {
    const r = RECIPES[u.id];
    return h('div', { class: 'got' }, img(dishImg(r.line, 1), 'px'), h('div', null, h('b', null, `レシピ「${r.name}」`), h('p', null, `台所で ${monsterName({ line: r.line, rank: 1 })} を作れるようになった。`), r.tip ? h('p', null, r.tip) : null));
  }
  const t = TECHS[u.id];
  return h('div', { class: 'got' }, h('span', { class: 'tech-badge' }, t.name), h('div', null, h('b', null, `調理手法「${t.name}」`), h('p', null, '台所で仲間に教えられる。'), t.tip ? h('p', null, t.tip) : null));
}

/** 使った素材の質を明かし、覚えた見分け方を見せる */
export function learnedView(ids: string[]) {
  return ids.map((id) => {
    const d = INGREDIENTS[id];
    return h('div', { class: 'got' }, img(itemImg(id, 3), 'px'), h('div', null, h('b', null, `見分け方を覚えた：${d.name}`), h('p', null, d.cues!.howto), h('p', { class: 'small' }, '次から、市場でこの素材の質が分かる。')));
  });
}

export function autoToggle() {
  const label = h('label', { class: 'auto-toggle' });
  const box = h('input', { type: 'checkbox' }) as HTMLInputElement;
  box.checked = autoCook();
  box.addEventListener('change', () => setAutoCook(box.checked));
  label.append(box, '調理の操作をおまかせにする（出来ばえは「ふつう」）');
  return label;
}

register('battle', (app: App, r: { id: number }) => {
  playBgm('battle');
  const st = stageOf(r.id);
  const opp = rollWild(st, Math.random);
  encounter(app, st, opp);
});

function encounter(app: App, st: StageDef, opp: Opponent) {
  const party = partyMonsters(app.save);
  let me = party[0];
  const pickRow = h('div', { class: 'pick-row' });
  const drawPick = () => pickRow.replaceChildren(...party.map((m) => h('button', { class: `pick${m === me ? ' sel' : ''}`, onclick: () => { me = m; drawPick(); } }, img(monsterImg(m.line, m.rank), 'px mon flip'), h('small', null, `Lv${m.level}`))));
  drawPick();
  mount(app.root,
    topBar('一品勝負', st.name, () => app.go({ name: 'stage', id: st.id })),
    h('div', { class: 'encounter' },
      h('div', { class: 'enc-shadow' }, img(shadowImg(opp.shadow), 'px shadow'), h('p', null, h('b', null, `${opp.shadow}の影`), 'が料理勝負を挑んできた！')),
      monsterCard(opp.monster, { likes: st.likes, dislikes: st.dislikes }),
    ),
    h('section', { class: 'panel' }, h('h3', null, '出す仲間'), pickRow),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'stage', id: st.id }) }, '立ち去る'),
      h('button', { class: 'btn big', onclick: () => duelScreen(app, st, opp, me) }, '勝負する'),
    ),
  );
}

/** かごから 1 つ選ぶ行。choose(key) で選ばれたキーを返す。 */
export function ingredientPicker(save: Save, st: StageDef, selected: () => string | null, choose: (k: string | null) => void, allowNone = false) {
  const row = h('div', { class: 'pickings' });
  const draw = () => row.replaceChildren(
    ...(allowNone ? [h('button', { class: `item none${selected() === null ? ' sel' : ''}`, onclick: () => { choose(null); draw(); } }, h('span', { class: 'item-name' }, 'なし'))] : []),
    ...itemKeys(save).map((k) => itemTile(save, k, save.items[k], { selected: selected() === k, likes: st.likes, dislikes: st.dislikes, onclick: () => { choose(k); draw(); } })),
  );
  draw();
  return { row, redraw: draw };
}

function duelScreen(app: App, st: StageDef, opp: Opponent, me: Monster) {
  const s = app.save;
  const judge = judgeOf(st);
  const them = opp.monster;
  let round = 0, a = 0, b = 0;
  let lastA: string | null = null, repA = 0, lastB: string | null = null, repB = 0;
  const usedTechs: string[] = [];
  const usedIngs: string[] = [];
  const reveals: string[] = [];
  let pick: string | null = null;

  const scoreA = h('b', { class: 'num' }, '0');
  const scoreB = h('b', { class: 'num' }, '0');
  const barA = h('i');
  const barB = h('i');
  const roundLabel = h('span', { class: 'round' });
  const log = h('div', { class: 'log' });
  const actions = h('div');
  const popA = h('div', { class: 'pop' });
  const popB = h('div', { class: 'pop' });

  const setBars = () => {
    const max = Math.max(a, b, 1);
    barA.style.width = `${(a / max) * 100}%`;
    barB.style.width = `${(b / max) * 100}%`;
    scoreA.textContent = String(a);
    scoreB.textContent = String(b);
  };

  const bestKey = () => bestIngredient(s, judge);

  const drawActions = () => {
    roundLabel.textContent = `${round + 1} / 3 皿目`;
    if (!pick || !s.items[pick]) pick = bestKey();
    const techRow = h('div', { class: 'techs' });
    const drawTechs = () => techRow.replaceChildren(...me.techs.map((t) => {
      const def = TECHS[t];
      const rep = t === lastA ? repA + 1 : 0;
      const pk = pick ? parseKey(pick) : null;
      const preview = scoreDish(me, { tech: t, repeat: rep, ingredient: pk?.id, quality: pk && knowsQuality(s, pk.id) ? pk.q : 2 }, judge, null);
      return h('button', { class: 'tech', onclick: () => void play(t) },
        h('b', null, def.name),
        h('small', null, techLabel(t).replace(def.name, '')),
        traitChip(def.trait, judge.likes.includes(def.trait) ? 'like' : judge.dislikes.includes(def.trait) ? 'dislike' : null),
        h('span', { class: 'est' }, `目安 ${preview.score}`),
        LINES[me.line].fav === t ? h('span', { class: 'badge ok' }, '得意') : null,
        !isPlayable(t) ? h('span', { class: 'small' }, '操作は準備中') : null,
        rep ? h('span', { class: 'warn' }, '続けると飽きられる') : null,
      );
    }));
    const picker = ingredientPicker(s, st, () => pick, (k) => { pick = k; drawTechs(); });
    drawTechs();
    actions.replaceChildren(
      h('section', { class: 'panel' }, h('h3', null, 'この皿に使う素材'), picker.row),
      h('section', { class: 'panel' }, h('h3', null, '調理手法（選ぶと調理の操作へ）'), techRow, autoToggle()),
    );
  };

  async function play(t: string) {
    if (!pick || !takeItem(s, pick)) return;
    const { id, q } = parseKey(pick);
    usedIngs.push(id);
    actions.replaceChildren(h('p', { class: 'small center' }, '調理中…'));
    const grade: Grade = await runCooking(t, LINES[me.line].fav === t);
    repA = t === lastA ? repA + 1 : 0; lastA = t; usedTechs.push(t);
    const oi = opponentIngredient(st, Math.random);
    const tb = bestTech(them, judge, lastB, repB, undefined, oi);
    repB = tb === lastB ? repB + 1 : 0; lastB = tb;
    const sa = scoreDish(me, { tech: t, repeat: repA, ingredient: id, quality: q, grade }, judge, Math.random);
    const sb = scoreDish(them, { tech: tb, repeat: repB, ingredient: oi, quality: 2, grade: opponentGrade(st, Math.random) }, judge, Math.random);
    se('hit', 0.4);
    popA.replaceChildren(h('b', null, `+${sa.score}`), h('small', null, `${TECHS[t].name}・${GRADES[grade].name}`));
    popA.className = 'pop show';
    await wait(500);
    popB.replaceChildren(h('b', null, `+${sb.score}`), h('small', null, TECHS[tb].name));
    popB.className = 'pop show';
    a += sa.score; b += sb.score;
    setBars();
    if (!knowsQuality(s, id) || INGREDIENTS[id].cues) reveals.push(`${INGREDIENTS[id].name}は${QUALITY[q].name}だった`);
    const note = (hits: string[], misses: string[]) => [hits.length ? `好み ${hits.map((x) => TRAITS[x as keyof typeof TRAITS].name).join('・')}` : '', misses.length ? `苦手 ${misses.map((x) => TRAITS[x as keyof typeof TRAITS].name).join('・')}` : ''].filter(Boolean).join(' / ');
    log.prepend(h('p', null, `${round + 1} 皿目：あなた ${sa.score}（${INGREDIENTS[id].name}・${QUALITY[q].name}、${GRADES[grade].name}。${note(sa.hits, sa.misses) || '—'}）、相手 ${sb.score}`));
    await wait(700);
    popA.className = 'pop'; popB.className = 'pop';
    round++;
    if (round < 3 && basketCount(s) > 0) drawActions();
    else finish();
  }

  function finish() {
    const won = a > b;
    const body: Node[] = [];
    const learned = learnCues(s, usedIngs);
    if (won) {
      se('win');
      s.wins++;
      const exp = winExp(them);
      const ups = shareExp(s, me.uid, exp);
      const loot = rollLoot(s, st, them, Math.random);
      s.money += loot.money;
      body.push(h('h3', { class: 'win' }, '勝ち！'), h('p', null, `賞金 ${loot.money} GUM。${monsterName(me)} は経験値 ${exp}（連れの仲間は半分）を得た。`));
      for (const [uid, n] of Object.entries(ups)) {
        const m = s.monsters.find((x) => x.uid === Number(uid));
        if (m) body.push(h('p', { class: 'up' }, `${monsterName(m)} のレベルが ${n} 上がった！（Lv ${m.level}）`));
      }
      if (loot.unique) { giveUnique(s, loot.unique); body.push(uniqueView(loot.unique)); se('get'); }
      for (const rec of recordsFor(s, st.id, [...usedTechs, ...usedIngs])) { s.records.push(rec.id); body.push(h('div', { class: 'record' }, h('b', null, `伝来の記録「${rec.title}」`), h('p', null, rec.text))); }
    } else {
      se('lose');
      body.push(h('h3', { class: 'lose' }, '負け……'), h('p', null, 'この土地の好みに合う素材と手法を選び、調理の腕も磨いてもう一度。'));
    }
    if (reveals.length) body.push(h('p', { class: 'small' }, reveals.join('、') + '。'));
    body.push(...learnedView(learned));
    app.commit();
    if (won && Math.random() < SCOUT_CHANCE) {
      const join = h('div', { class: 'scout' },
        img(monsterImg(them.line, them.rank), 'px mon'),
        h('p', null, `${monsterName(them)} が仲間になりたそうにこちらを見ている。`),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', onclick: () => join.replaceChildren(h('p', null, '見送った。')) }, '見送る'),
          h('button', {
            class: 'btn', onclick: () => {
              addMonster(s, makeMonster(s, them.line, them.rank, them.level, them.traits, them.techs));
              app.commit();
              join.replaceChildren(h('p', null, `${monsterName(them)} が仲間になった！`));
              se('get');
            },
          }, '仲間にする'),
        ),
      );
      body.push(join);
    }
    const more = basketCount(s) >= 3;
    modal(
      ...body,
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => { closeAll(); app.go({ name: 'stage', id: st.id }); } }, '屋台へ戻る'),
        more ? h('button', { class: 'btn', onclick: () => { closeAll(); app.go({ name: 'battle', id: st.id }); } }, '続けて勝負を待つ') : h('button', { class: 'btn', disabled: true }, '素材が尽きた'),
      ),
    );
  }

  mount(app.root,
    topBar('一品勝負', st.name, null),
    h('div', { class: 'judge' }, h('span', null, '審査：この土地の舌　'), traitChips(st.likes, st.likes), h('span', null, ' 苦手 '), traitChips(st.dislikes, [], st.dislikes)),
    h('div', { class: 'arena' },
      h('div', { class: 'side me' }, popA, img(monsterImg(me.line, me.rank), 'px mon big flip'), h('b', null, monsterName(me)), h('small', null, `Lv ${me.level}`), traitChips(me.traits, judge.likes, judge.dislikes)),
      h('div', { class: 'vs' }, 'VS'),
      h('div', { class: 'side them' }, popB, img(monsterImg(them.line, them.rank), 'px mon big'), h('b', null, monsterName(them)), h('small', null, `Lv ${them.level}・${opp.shadow}の影`), traitChips(them.traits, judge.likes, judge.dislikes)),
    ),
    h('div', { class: 'scores' },
      h('div', { class: 'sc me' }, scoreA, h('div', { class: 'bar' }, barA)),
      h('div', { class: 'sc them' }, h('div', { class: 'bar' }, barB), scoreB),
    ),
    h('div', { class: 'round-row' }, roundLabel),
    actions,
    log,
  );
  drawActions();
}

function closeAll() {
  document.querySelectorAll('.modal-wrap').forEach((e) => e.remove());
}
