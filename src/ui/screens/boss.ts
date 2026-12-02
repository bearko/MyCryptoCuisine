// ボスとのコース料理対決（前菜・メイン・デザート）。

import { COURSES, GRADES, INGREDIENTS, LINES, QUALITY, stageOf, TECHS, type Course, type Quality, type StageDef } from '../../game/data';
import {
  bestIngredient, bestTech, bossCourse, bossLoot, gainExp, giveUnique, itemKeys, judgeOf, knowsQuality, learnCues, opponentGrade,
  opponentIngredient, parseKey, partyMonsters, scoreDish, takeItem, winExp, type Monster,
} from '../../game/rules';
import { monsterName, register, techLabel, topBar, traitChip, traitChips, type App } from '../app';
import { heroImg, monsterImg } from '../assets';
import { playBgm, se } from '../audio';
import { h, img, modal, mount, wait } from '../dom';
import { runCooking } from '../cooking';
import { autoToggle, ingredientPicker, learnedView, uniqueView } from './battle';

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
  const s = app.save;
  const judge = judgeOf(st);
  const boss = bossCourse(st);
  let i = 0, a = 0, b = 0;
  let pick: string | null = null;
  let finish: string | null = null;
  const usedIngs: string[] = [];

  const stageEl = h('div');
  const scoreA = h('b', { class: 'num' }, '0');
  const scoreB = h('b', { class: 'num' }, '0');
  const log = h('div', { class: 'log' });

  const drawRound = () => {
    const c = ORDER[i];
    const me = slots[i];
    const them = boss[c];
    if (!pick || !s.items[pick]) pick = bestIngredient(s, judge);
    finish = null;
    const techRow = h('div', { class: 'techs' });
    const drawTechs = () => techRow.replaceChildren(...me.techs.map((t) => {
      const def = TECHS[t];
      const pk = pick ? parseKey(pick) : null;
      const fk = finish ? parseKey(finish) : null;
      const p = scoreDish(me, { tech: t, repeat: 0, course: c, ingredient: pk?.id, quality: pk && knowsQuality(s, pk.id) ? pk.q : 2, finish: fk?.id }, judge, null);
      return h('button', { class: 'tech', onclick: () => void play(t) },
        h('b', null, def.name), h('small', null, techLabel(t).replace(def.name, '')),
        traitChip(def.trait, judge.likes.includes(def.trait) ? 'like' : judge.dislikes.includes(def.trait) ? 'dislike' : null),
        h('span', { class: 'est' }, `目安 ${p.score}`),
        LINES[me.line].fav === t ? h('span', { class: 'badge ok' }, '得意') : null,
      );
    }));
    const ing = ingredientPicker(s, st, () => pick, (k) => { pick = k; if (k && finish === k && (s.items[k] ?? 0) < 2) finish = null; drawTechs(); });
    const fin = ingredientPicker(s, st, () => finish, (k) => { finish = k && k === pick && (s.items[k] ?? 0) < 2 ? null : k; drawTechs(); }, true);
    drawTechs();
    stageEl.replaceChildren(
      h('div', { class: 'round-row' }, h('span', { class: 'round' }, `${i + 1} 皿目：${COURSES[c]}`)),
      h('div', { class: 'arena' },
        h('div', { class: 'side me' }, img(monsterImg(me.line, me.rank), 'px mon big flip'), h('b', null, monsterName(me)), traitChips(me.traits, judge.likes, judge.dislikes)),
        h('div', { class: 'vs' }, 'VS'),
        h('div', { class: 'side them' }, img(monsterImg(them.line, them.rank), 'px mon big'), h('b', null, monsterName(them)), traitChips(them.traits, judge.likes, judge.dislikes)),
      ),
      h('section', { class: 'panel' }, h('h3', null, 'この皿に使う素材'), ing.row),
      h('section', { class: 'panel' }, h('h3', null, '仕上げ（もう 1 つ素材を使う・×1.1 と特性が足される）'), fin.row),
      h('section', { class: 'panel' }, h('h3', null, '調理手法（選ぶと調理の操作へ）'), techRow, autoToggle()),
    );
  };

  async function play(t: string) {
    const c = ORDER[i];
    const me = slots[i];
    const them = boss[c];
    let id: string | undefined, q: Quality | undefined;
    if (pick && takeItem(s, pick)) { ({ id, q } = parseKey(pick)); usedIngs.push(id); }
    let fid: string | undefined;
    if (finish && takeItem(s, finish)) { fid = parseKey(finish).id; usedIngs.push(fid); }
    stageEl.querySelectorAll('.techs, .pickings').forEach((e) => e.replaceChildren(h('p', { class: 'small center' }, '調理中…')));
    const grade = await runCooking(t, LINES[me.line].fav === t);
    const sa = scoreDish(me, { tech: t, repeat: 0, course: c, ingredient: id, quality: q, grade, finish: fid }, judge, Math.random);
    const oi = opponentIngredient(st, Math.random);
    const tb = bestTech(them, judge, null, 0, c, oi);
    const sb = scoreDish(them, { tech: tb, repeat: 0, course: c, ingredient: oi, quality: 2, grade: opponentGrade(st, Math.random, true) }, judge, Math.random);
    se('hit', 0.4);
    await wait(400);
    a += sa.score; b += sb.score;
    scoreA.textContent = String(a); scoreB.textContent = String(b);
    log.prepend(h('p', null, `${COURSES[c]}：あなた ${sa.score}（${TECHS[t].name}・${GRADES[grade].name}${id ? `、${INGREDIENTS[id].name}・${QUALITY[q!].name}` : ''}${fid ? `＋${INGREDIENTS[fid].name}` : ''}）、${st.boss.name} ${sb.score}（${TECHS[tb].name}）`));
    i++;
    if (i < 3) drawRound();
    else done();
  }

  function done() {
    const won = a > b;
    const body: Node[] = [];
    const learned = learnCues(s, usedIngs);
    if (won) {
      se('win');
      const first = !s.cleared.includes(st.id);
      if (first) s.cleared.push(st.id);
      const exp = winExp(boss.main) * 2;
      // 3 体とも皿に出たので、全員に満額
      for (const m of slots) gainExp(m, exp);
      const loot = bossLoot(s, st);
      s.money += loot.money;
      body.push(h('h3', { class: 'win' }, `${st.boss.name}をうならせた！`), h('p', { class: 'quote' }, '「見事な料理であった」'), h('p', null, `賞金 ${loot.money} GUM。仲間たちは経験値を得た。`));
      for (const u of loot.uniques) { giveUnique(s, u); body.push(uniqueView(u)); }
      if (first) body.push(h('p', { class: 'up' }, `${st.name}を制覇した！`));
    } else {
      se('lose');
      body.push(h('h3', { class: 'lose' }, 'まだ届かない……'), h('p', null, `「${st.boss.quote}」`), h('p', null, '好まれる特性を持つ仲間を育て、上物の素材をとっておき、調理の腕も磨こう。'));
    }
    body.push(...learnedView(learned));
    app.commit();
    modal(...body, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-wrap').forEach((e) => e.remove()); app.go(won ? { name: 'map' } : { name: 'stage', id: st.id }); } }, won ? '地図へ' : '屋台へ戻る')));
  }

  mount(app.root,
    topBar('コース料理対決', `${st.boss.name}・${st.name}`, null),
    h('div', { class: 'boss-bar' }, img(heroImg(st.boss.heroId), 'px boss-face'), h('div', { class: 'scores' }, h('div', { class: 'sc me' }, h('small', null, 'あなた'), scoreA), h('div', { class: 'sc them' }, h('small', null, st.boss.name), scoreB))),
    stageEl,
    log,
  );
  drawRound();
}
