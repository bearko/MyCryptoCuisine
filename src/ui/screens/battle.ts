// 一品勝負（野生の料理人＝シャドーヒーロー）。

import { RECIPES, stageOf, TECHS, TOOLS, TRAITS, type StageDef } from '../../game/data';
import {
  addMonster, bestTech, giveItem, giveUnique, judgeOf, makeMonster, partyMonsters, recordsFor, rollLoot, rollWild,
  scoreDish, SCOUT_CHANCE, shareExp, winExp, type Monster, type Opponent, type Unique,
} from '../../game/rules';
import { monsterCard, monsterName, register, techLabel, topBar, traitChip, traitChips, type App } from '../app';
import { dishImg, itemImg, monsterImg, shadowImg } from '../assets';
import { playBgm, se } from '../audio';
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
  const drawPick = () => pickRow.replaceChildren(...party.map((m) => {
    const b = h('button', { class: `pick${m === me ? ' sel' : ''}`, onclick: () => { me = m; drawPick(); } }, img(monsterImg(m.line, m.rank), 'px mon flip'), h('small', null, `Lv${m.level}`));
    return b;
  }));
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

function duelScreen(app: App, st: StageDef, opp: Opponent, me: Monster) {
  const judge = judgeOf(st);
  const them = opp.monster;
  let round = 0, a = 0, b = 0;
  let lastA: string | null = null, repA = 0, lastB: string | null = null, repB = 0;
  const used: string[] = [];

  const scoreA = h('b', { class: 'num' }, '0');
  const scoreB = h('b', { class: 'num' }, '0');
  const barA = h('i');
  const barB = h('i');
  const roundLabel = h('span', { class: 'round' });
  const log = h('div', { class: 'log' });
  const actions = h('div', { class: 'techs' });
  const popA = h('div', { class: 'pop' });
  const popB = h('div', { class: 'pop' });

  const setBars = () => {
    const max = Math.max(a, b, 1);
    barA.style.width = `${(a / max) * 100}%`;
    barB.style.width = `${(b / max) * 100}%`;
    scoreA.textContent = String(a);
    scoreB.textContent = String(b);
  };

  const drawActions = () => {
    roundLabel.textContent = `${round + 1} / 3 品目の審査`;
    actions.replaceChildren(...me.techs.map((t) => {
      const def = TECHS[t];
      const rep = t === lastA ? repA + 1 : 0;
      const preview = scoreDish(me, { tech: t, repeat: rep }, judge, null);
      return h('button', { class: 'tech', onclick: () => void play(t) },
        h('b', null, def.name),
        h('small', null, techLabel(t).replace(def.name, '')),
        traitChip(def.trait, judge.likes.includes(def.trait) ? 'like' : judge.dislikes.includes(def.trait) ? 'dislike' : null),
        h('span', { class: 'est' }, `目安 ${preview.score}`),
        rep ? h('span', { class: 'warn' }, '続けると飽きられる') : null,
      );
    }));
  };

  async function play(t: string) {
    actions.replaceChildren(h('p', { class: 'small center' }, '審査中…'));
    repA = t === lastA ? repA + 1 : 0; lastA = t; used.push(t);
    const tb = bestTech(them, judge, lastB, repB);
    repB = tb === lastB ? repB + 1 : 0; lastB = tb;
    const sa = scoreDish(me, { tech: t, repeat: repA }, judge, Math.random);
    const sb = scoreDish(them, { tech: tb, repeat: repB }, judge, Math.random);
    se('hit', 0.4);
    popA.replaceChildren(h('b', null, `+${sa.score}`), h('small', null, TECHS[t].name));
    popA.className = 'pop show';
    await wait(500);
    popB.replaceChildren(h('b', null, `+${sb.score}`), h('small', null, TECHS[tb].name));
    popB.className = 'pop show';
    a += sa.score; b += sb.score;
    setBars();
    const note = (hits: string[], misses: string[]) => [hits.length ? `好み ${hits.map((x) => TRAITS[x as keyof typeof TRAITS].name).join('・')}` : '', misses.length ? `苦手 ${misses.map((x) => TRAITS[x as keyof typeof TRAITS].name).join('・')}` : ''].filter(Boolean).join(' / ');
    log.prepend(h('p', null, `${round + 1} 品目：あなた ${sa.score}（${note(sa.hits, sa.misses) || '—'}）、相手 ${sb.score}`));
    await wait(700);
    popA.className = 'pop'; popB.className = 'pop';
    round++;
    if (round < 3) drawActions();
    else finish();
  }

  function finish() {
    const won = a > b;
    const s = app.save;
    const body: Node[] = [];
    if (won) {
      se('win');
      s.wins++;
      const exp = winExp(them);
      const ups = shareExp(s, me.uid, exp);
      body.push(h('h3', { class: 'win' }, '勝ち！'), h('p', null, `${monsterName(me)} は経験値 ${exp}（連れの仲間は半分）を得た。`));
      for (const [uid, n] of Object.entries(ups)) {
        const m = s.monsters.find((x) => x.uid === Number(uid));
        if (m) body.push(h('p', { class: 'up' }, `${monsterName(m)} のレベルが ${n} 上がった！（Lv ${m.level}）`));
      }
      const loot = rollLoot(s, st, Math.random);
      loot.items.forEach((i) => giveItem(s, i));
      body.push(h('div', { class: 'loot' }, h('small', null, '手に入れた素材'), loot.items.map((i) => img(itemImg(i), 'px'))));
      if (loot.unique) { giveUnique(s, loot.unique); body.push(uniqueView(loot.unique)); se('get'); }
      const recs = recordsFor(s, st.id, used);
      for (const rec of recs) { s.records.push(rec.id); body.push(h('div', { class: 'record' }, h('b', null, `伝来の記録「${rec.title}」`), h('p', null, rec.text))); }
      app.commit();
      if (Math.random() < SCOUT_CHANCE) {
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
    } else {
      se('lose');
      body.push(h('h3', { class: 'lose' }, '負け……'), h('p', null, 'この土地の好みに合う特性や手法をそろえて、もう一度挑もう。'));
    }
    modal(
      ...body,
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', onclick: () => { closeAll(); app.go({ name: 'stage', id: st.id }); } }, '拠点へ'),
        h('button', { class: 'btn', onclick: () => { closeAll(); app.go({ name: 'battle', id: st.id }); } }, '続けて探す'),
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
