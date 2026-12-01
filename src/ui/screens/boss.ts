// ボスとのコース料理対決（前菜・メイン・デザート）。

import { COURSES, INGREDIENTS, LINES, stageOf, TECHS, type Course, type StageDef } from '../../game/data';
import {
  bestTech, bossCourse, bossLoot, gainExp, giveItem, giveUnique, judgeOf, partyMonsters, scoreDish, winExp, type Monster,
} from '../../game/rules';
import { itemTile, monsterName, register, techLabel, topBar, traitChip, traitChips, type App } from '../app';
import { heroImg, itemImg, monsterImg } from '../assets';
import { playBgm, se } from '../audio';
import { h, img, modal, mount, wait } from '../dom';
import { uniqueView } from './battle';

const ORDER: Course[] = ['starter', 'main', 'dessert'];

register('boss', (app: App, r: { id: number }) => {
  playBgm('boss');
  const st = stageOf(r.id);
  const party = partyMonsters(app.save);
  // コースの合う系統を先にならべる
  const slots: Monster[] = [];
  const rest = [...party];
  for (const c of ORDER) {
    const i = rest.findIndex((m) => LINES[m.line].course === c);
    slots.push(i >= 0 ? rest.splice(i, 1)[0] : rest.shift()!);
  }
  arrange(app, st, slots);
});

function arrange(app: App, st: StageDef, slots: Monster[]) {
  let picked: number | null = null;
  const list = h('div', { class: 'course-slots' });
  const draw = () => list.replaceChildren(...ORDER.map((c, i) => {
    const m = slots[i];
    const match = LINES[m.line].course === c;
    return h('button', {
      class: `slot${picked === i ? ' sel' : ''}`, onclick: () => {
        if (picked === null) picked = i;
        else { [slots[picked], slots[i]] = [slots[i], slots[picked]]; picked = null; }
        draw();
      },
    },
      h('span', { class: 'slot-course' }, COURSES[c]),
      img(monsterImg(m.line, m.rank), 'px mon flip'),
      h('span', { class: 'slot-name' }, monsterName(m), h('small', null, ` Lv${m.level}`)),
      match ? h('span', { class: 'badge ok' }, 'コースに合う ×1.2') : h('span', { class: 'badge' }, `本来は${COURSES[LINES[m.line].course]}`),
    );
  }));
  draw();
  mount(app.root,
    topBar('コース料理対決', st.name, () => app.go({ name: 'stage', id: st.id })),
    h('div', { class: 'boss-intro' },
      img(heroImg(st.boss.heroId), 'px boss-face big'),
      h('div', null, h('b', null, st.boss.name), h('p', { class: 'quote' }, `「${st.boss.quote}」`), h('p', { class: 'small' }, st.boss.story)),
    ),
    h('div', { class: 'judge' }, h('span', null, '好き '), traitChips(st.likes, st.likes), h('span', null, '　苦手 '), traitChips(st.dislikes, [], st.dislikes)),
    h('section', { class: 'panel' }, h('h3', null, 'コースの順番'), h('p', { class: 'small' }, '2 つの皿を順にタップすると入れかわります。料理の本来のコースに合わせると点が上がります。'), list),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'stage', id: st.id }) }, 'やめる'),
      h('button', { class: 'btn big', onclick: () => fight(app, st, slots) }, '対決をはじめる'),
    ),
  );
}

function fight(app: App, st: StageDef, slots: Monster[]) {
  const judge = judgeOf(st);
  const boss = bossCourse(st);
  let i = 0, a = 0, b = 0;
  let finish: string | null = null;

  const stageEl = h('div');
  const scoreA = h('b', { class: 'num' }, '0');
  const scoreB = h('b', { class: 'num' }, '0');
  const log = h('div', { class: 'log' });

  const drawRound = () => {
    const c = ORDER[i];
    const me = slots[i];
    const them = boss[c];
    finish = null;
    const fins = Object.keys(app.save.items).filter((k) => app.save.items[k] > 0);
    const finRow = h('div', { class: 'items small-items' });
    const techRow = h('div', { class: 'techs' });
    const drawTechs = () => techRow.replaceChildren(...me.techs.map((t) => {
      const def = TECHS[t];
      const p = scoreDish(me, { tech: t, repeat: 0, course: c, finish: finish ?? undefined }, judge, null);
      return h('button', { class: 'tech', onclick: () => void play(t) },
        h('b', null, def.name), h('small', null, techLabel(t).replace(def.name, '')),
        traitChip(def.trait, judge.likes.includes(def.trait) ? 'like' : judge.dislikes.includes(def.trait) ? 'dislike' : null),
        h('span', { class: 'est' }, `目安 ${p.score}`),
      );
    }));
    const drawFins = () => finRow.replaceChildren(
      h('button', { class: `item none${finish === null ? ' sel' : ''}`, onclick: () => { finish = null; drawFins(); drawTechs(); } }, h('span', { class: 'item-name' }, '仕上げなし')),
      ...fins.map((k) => itemTile(k, app.save.items[k], {
        selected: finish === k, dim: judge.dislikes.includes(INGREDIENTS[k].trait),
        onclick: () => { finish = finish === k ? null : k; drawFins(); drawTechs(); },
      })),
    );
    drawFins(); drawTechs();
    stageEl.replaceChildren(
      h('div', { class: 'round-row' }, h('span', { class: 'round' }, `${i + 1} 皿目：${COURSES[c]}`)),
      h('div', { class: 'arena' },
        h('div', { class: 'side me' }, img(monsterImg(me.line, me.rank), 'px mon big flip'), h('b', null, monsterName(me)), traitChips(me.traits, judge.likes, judge.dislikes)),
        h('div', { class: 'vs' }, 'VS'),
        h('div', { class: 'side them' }, img(monsterImg(them.line, them.rank), 'px mon big'), h('b', null, monsterName(them)), traitChips(them.traits, judge.likes, judge.dislikes)),
      ),
      h('section', { class: 'panel' }, h('h3', null, '仕上げ（素材を 1 つ使う・×1.1 と特性が足される）'), finRow),
      h('section', { class: 'panel' }, h('h3', null, '調理手法'), techRow),
    );
  };

  async function play(t: string) {
    const c = ORDER[i];
    const me = slots[i];
    const them = boss[c];
    if (finish) app.save.items[finish] -= 1;
    const sa = scoreDish(me, { tech: t, repeat: 0, course: c, finish: finish ?? undefined }, judge, Math.random);
    const tb = bestTech(them, judge, null, 0, c);
    const sb = scoreDish(them, { tech: tb, repeat: 0, course: c }, judge, Math.random);
    se('hit', 0.4);
    stageEl.querySelectorAll('.techs, .small-items').forEach((e) => e.replaceChildren(h('p', { class: 'small center' }, '審査中…')));
    await wait(600);
    a += sa.score; b += sb.score;
    scoreA.textContent = String(a); scoreB.textContent = String(b);
    log.prepend(h('p', null, `${COURSES[c]}：あなた ${sa.score}（${TECHS[t].name}${finish ? `＋${INGREDIENTS[finish].name}` : ''}）、${st.boss.name} ${sb.score}（${TECHS[tb].name}）`));
    i++;
    if (i < 3) drawRound();
    else done();
  }

  function done() {
    const s = app.save;
    const won = a > b;
    const body: Node[] = [];
    if (won) {
      se('win');
      const first = !s.cleared.includes(st.id);
      if (first) s.cleared.push(st.id);
      const exp = winExp(boss.main) * 2;
      // 3 体とも皿に出たので、全員に満額
      for (const m of slots) gainExp(m, exp);
      body.push(h('h3', { class: 'win' }, `${st.boss.name}をうならせた！`), h('p', { class: 'quote' }, '「見事な料理であった」'), h('p', null, `仲間たちは経験値を得た。`));
      const loot = bossLoot(s, st, Math.random);
      loot.items.forEach((k) => giveItem(s, k));
      body.push(h('div', { class: 'loot' }, h('small', null, '手に入れた素材'), loot.items.map((k) => img(itemImg(k), 'px'))));
      for (const u of loot.uniques) { giveUnique(s, u); body.push(uniqueView(u)); }
      if (first) body.push(h('p', { class: 'up' }, `${st.name}を制覇した！`));
    } else {
      se('lose');
      body.push(h('h3', { class: 'lose' }, 'まだ届かない……'), h('p', null, `「${st.boss.quote}」`), h('p', null, '好まれる特性を持つ仲間を育て、仕上げの素材も使ってみよう。'));
    }
    app.commit();
    modal(...body, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-wrap').forEach((e) => e.remove()); app.go({ name: won ? 'map' : 'stage', id: st.id } as any); } }, won ? '地図へ' : '拠点へ')));
  }

  mount(app.root,
    topBar('コース料理対決', `${st.boss.name}・${st.name}`, null),
    h('div', { class: 'boss-bar' }, img(heroImg(st.boss.heroId), 'px boss-face'), h('div', { class: 'scores' }, h('div', { class: 'sc me' }, h('small', null, 'あなた'), scoreA), h('div', { class: 'sc them' }, h('small', null, st.boss.name), scoreB))),
    stageEl,
    log,
  );
  drawRound();
}
