// 台所：調理・掛け合わせ・調理手法を教える。

import { INGREDIENTS, LINES, RECIPES, stageOf, TECHS, TOOLS, TRAITS, type StageId, type TraitId } from '../../game/data';
import {
  BREED_LEVEL, breed, canBreed, canCook, childBonus, childRank, cook, defaultChildTechs, defaultChildTraits, MAX_TECHS,
  MAX_TRAITS, monsterById, parseKey, recordsFor, teach, type Monster,
} from '../../game/rules';
import { itemTile, monsterCard, monsterName, register, section, techLabel, topBar, traitChip, type App, type Route } from '../app';
import { dishImg, monsterImg, rarityName } from '../assets';
import { se } from '../audio';
import { h, img, modal, mount, toast, wait } from '../dom';
import { learnedView } from './battle';

type Tab = 'cook' | 'breed' | 'teach';

register('kitchen', (app: App, r: { id: number | null; tab?: Tab }) => {
  const tab: Tab = r.tab ?? 'cook';
  const back: Route = r.id ? { name: 'stage', id: r.id } : { name: 'map' };
  const where = r.id ? stageOf(r.id).name : null;
  const tabs = h('div', { class: 'tabs' }, (['cook', 'breed', 'teach'] as Tab[]).map((t) => h('button', {
    class: `tab${t === tab ? ' sel' : ''}`, onclick: () => app.go({ name: 'kitchen', id: r.id, tab: t }),
  }, t === 'cook' ? '調理' : t === 'breed' ? '掛け合わせ' : '手法を教える')));
  const body = tab === 'cook' ? cookView(app, r.id as StageId | null) : tab === 'breed' ? breedView(app, r.id) : teachView(app, r.id);
  mount(app.root, topBar('台所', where ? `${where}の台所` : '旅の台所', () => app.go(back)), tabs, body);
});

// ---------------------------------------------------------------- 調理

function cookView(app: App, at: StageId | null) {
  const s = app.save;
  let recipe = s.recipes[s.recipes.length - 1];
  let tool = s.tools[s.tools.length - 1];
  const chosen: string[] = [];
  const wrap = h('div');
  const draw = () => {
    const err = canCook(s, recipe, tool, chosen);
    const line = RECIPES[recipe].line;
    const ids = chosen.map((k) => parseKey(k).id);
    const traits = [...new Set<TraitId>([LINES[line].native[0], ...ids.map((i) => INGREDIENTS[i].trait), TOOLS[tool].trait])].slice(0, MAX_TRAITS);
    const recs = at ? recordsFor(s, at, ids) : [];
    wrap.replaceChildren(
      section('レシピ', h('div', { class: 'recipes' }, s.recipes.map((id) => {
        const rc = RECIPES[id];
        return h('button', { class: `recipe${id === recipe ? ' sel' : ''}`, onclick: () => { recipe = id; draw(); } }, img(dishImg(rc.line, 1), 'px'), h('span', null, rc.name), h('small', null, `→ ${LINES[rc.line].name}`));
      }))),
      section('調理器具（できる料理に特性が付く）', h('div', { class: 'items' }, s.tools.map((id) => h('button', { class: `item${id === tool ? ' sel' : ''}`, onclick: () => { tool = id; draw(); } },
        img(`items/${id}.png`, 'px'), h('span', { class: 'item-name' }, TOOLS[id].name), h('span', { class: 'item-trait', style: `--c:${TRAITS[TOOLS[id].trait].color}` }, TRAITS[TOOLS[id].trait].name))))),
      section(`素材を 2 つ（${chosen.length}/2）`,
        h('div', { class: 'items' }, Object.keys(s.items).filter((i) => s.items[i] > 0).map((i) => {
          const n = chosen.filter((x) => x === i).length;
          return itemTile(s, i, s.items[i] - n, {
            selected: n > 0, onclick: () => {
              if (n > 0 && (chosen.length >= 2 || s.items[i] - n <= 0)) chosen.splice(chosen.indexOf(i), 1);
              else if (chosen.length < 2 && s.items[i] - n > 0) chosen.push(i);
              else if (n > 0) chosen.splice(chosen.indexOf(i), 1);
              draw();
            },
          });
        })),
        Object.values(s.items).every((n) => n <= 0) ? h('p', { class: 'small' }, '素材がありません。朝の市場で仕入れられます。') : null,
      ),
      h('section', { class: 'panel preview' },
        h('h3', null, 'できあがり'),
        h('div', { class: 'pv' }, img(dishImg(line, 1), 'px'), h('span', { class: 'arrow' }, '→'), img(monsterImg(line, 1), 'px mon'),
          h('div', null, h('b', null, `${RECIPES[recipe].name}：${LINES[line].name}`), h('div', null, traits.map((t) => traitChip(t))))),
        recs.length ? h('p', { class: 'record-hint' }, `この土地で使うと、伝来の記録が開きそう！（${recs.map((x) => x.title).join('、')}）`) : null,
        h('button', {
          class: 'btn big', disabled: !!err, onclick: async () => {
            const res = cook(s, recipe, tool, [...chosen], at);
            app.commit();
            se('cook');
            await reveal(res.monster);
            for (const rec of res.records) modal(h('h3', null, `伝来の記録「${rec.title}」`), h('p', null, rec.text), h('p', { class: 'up' }, '記録の力で、レベルが 2 上がった状態で生まれた。'));
            if (res.learned.length) modal(...learnedView(res.learned));
            if (res.monster.bonus) toast(`上物の素材のおかげで、素質 +${res.monster.bonus}% で生まれた`);
            chosen.length = 0;
            draw();
          },
        }, err ?? 'つくる'),
      ),
    );
  };
  draw();
  return wrap;
}

async function reveal(m: Monster) {
  const art = h('div', { class: 'reveal-art' }, img(dishImg(m.line, m.rank), 'px dish'));
  const text = h('p', null, `${monsterName(m)}ができた……`);
  const close = modal(art, text);
  await wait(900);
  art.replaceChildren(img(monsterImg(m.line, m.rank), 'px mon pop-in'));
  text.textContent = `${monsterName(m)}が精霊として目を覚ました！`;
  await wait(400);
  text.after(h('button', { class: 'btn', onclick: () => close() }, '仲間にした'));
}

// ---------------------------------------------------------------- 掛け合わせ

function breedView(app: App, at: number | null) {
  const s = app.save;
  let a: number | null = null;
  let b: number | null = null;
  let traits: TraitId[] = [];
  let techs: string[] = [];
  const wrap = h('div');
  const judge = at ? { likes: stageOf(at).likes, dislikes: stageOf(at).dislikes } : undefined;
  const draw = () => {
    const ma = a !== null ? monsterById(s, a) : undefined;
    const mb = b !== null ? monsterById(s, b) : undefined;
    const err = a !== null && b !== null ? canBreed(s, a, b) : '親を 2 体選んでください';
    const list = h('div', { class: 'mlist' }, s.monsters.map((m) => monsterCard(m, {
      selected: m.uid === a || m.uid === b,
      extra: m.uid === a ? h('span', { class: 'badge ok' }, '主の親（系統を受けつぐ）') : m.uid === b ? h('span', { class: 'badge' }, '副の親') : m.level < BREED_LEVEL ? h('span', { class: 'badge' }, `Lv${BREED_LEVEL} から`) : undefined,
      onclick: () => {
        if (m.uid === a) a = null;
        else if (m.uid === b) b = null;
        else if (a === null) a = m.uid;
        else b = m.uid;
        if (a !== null && b !== null) {
          const x = monsterById(s, a)!, y = monsterById(s, b)!;
          traits = defaultChildTraits(x, y, judge);
          techs = defaultChildTechs(x, y);
        }
        draw();
      },
    })));
    let preview: Node | null = null;
    if (ma && mb) {
      const rank = childRank(ma, mb);
      const nativeT = LINES[ma.line].native[0];
      const pool = [...new Set([...ma.traits, ...mb.traits])].filter((t) => t !== nativeT);
      const techPool = [...new Set([...ma.techs, ...mb.techs])];
      preview = h('section', { class: 'panel preview' },
        h('h3', null, '生まれる子'),
        h('div', { class: 'pv' }, img(monsterImg(ma.line, ma.rank), 'px mon'), h('span', { class: 'arrow' }, '＋'), img(monsterImg(mb.line, mb.rank), 'px mon'), h('span', { class: 'arrow' }, '→'), img(monsterImg(ma.line, rank), 'px mon')),
        h('p', null, h('b', null, monsterName({ line: ma.line, rank })), `（${rarityName(rank)}）・レベル 1 から・素質 +${childBonus(ma, mb)}%`),
        h('p', { class: 'small' }, `受けつぐ特性（${LINES[ma.line].name}の「${TRAITS[nativeT].name}」は必ず。ほかに ${MAX_TRAITS - 1} つまで）`),
        h('div', { class: 'chips pickable' }, pool.map((t) => h('button', {
          class: `chip${traits.includes(t) ? ' on' : ''}${judge?.likes.includes(t) ? ' like' : ''}${judge?.dislikes.includes(t) ? ' dislike' : ''}`, style: `--c:${TRAITS[t].color}`,
          onclick: () => { traits = traits.includes(t) ? traits.filter((x) => x !== t) : traits.length < MAX_TRAITS - 1 ? [...traits, t] : traits; draw(); },
        }, TRAITS[t].name))),
        h('p', { class: 'small' }, `受けつぐ調理手法（${MAX_TECHS} つまで）`),
        h('div', { class: 'chips pickable' }, techPool.map((t) => h('button', {
          class: `chip tech-chip${techs.includes(t) ? ' on' : ''}`,
          onclick: () => { techs = techs.includes(t) ? techs.filter((x) => x !== t) : techs.length < MAX_TECHS ? [...techs, t] : techs; draw(); },
        }, TECHS[t].name))),
      );
    }
    wrap.replaceChildren(
      h('p', { class: 'lead-text' }, `2 体の仲間を掛け合わせて、新しい 1 体を生みます。親の 2 体はいなくなります。同じランクどうしならランクが上がります。どちらもレベル ${BREED_LEVEL} 以上が必要です。`),
      list,
      preview ?? "",
      h('button', {
        class: 'btn big', disabled: !!err || !techs.length, onclick: async () => {
          const child = breed(s, a!, b!, traits, techs);
          app.commit();
          se('cook');
          await reveal(child);
          a = null; b = null;
          draw();
        },
      }, err ?? (!techs.length ? '手法を 1 つ以上' : '掛け合わせる')),
    );
  };
  draw();
  return wrap;
}

// ---------------------------------------------------------------- 手法を教える

function teachView(app: App, at: number | null) {
  const s = app.save;
  let who: number | null = s.party[0] ?? null;
  const wrap = h('div');
  const judge = at ? stageOf(at) : null;
  const draw = () => {
    const m = who !== null ? monsterById(s, who) : undefined;
    wrap.replaceChildren(
      section('覚えている調理手法', h('div', { class: 'tech-list' }, s.techs.map((t) => {
        const def = TECHS[t];
        const has = m?.techs.includes(t);
        return h('button', {
          class: `tech${has ? ' has' : ''}`, disabled: !m || has, onclick: () => {
            if (!m) return;
            if (m.techs.length < MAX_TECHS) { teach(s, m.uid, t); app.commit(); toast(`${monsterName(m)} は「${def.name}」を覚えた`); draw(); return; }
            const close = modal(h('h3', null, `「${def.name}」の代わりに忘れる手法`), h('div', { class: 'techs' }, m.techs.map((old) => h('button', {
              class: 'tech', onclick: () => { teach(s, m.uid, t, old); app.commit(); close(); toast(`${TECHS[old].name} を忘れて ${def.name} を覚えた`); draw(); },
            }, h('b', null, TECHS[old].name), h('small', null, techLabel(old)))), h('button', { class: 'btn ghost', onclick: () => close() }, 'やめる')));
          },
        }, h('b', null, def.name), h('small', null, techLabel(t).replace(def.name, '')), traitChip(def.trait, judge?.likes.includes(def.trait) ? 'like' : judge?.dislikes.includes(def.trait) ? 'dislike' : null), has ? h('span', { class: 'est' }, '覚えている') : null);
      }))),
      section('教える仲間', h('div', { class: 'mlist' }, s.monsters.map((x) => monsterCard(x, {
        selected: x.uid === who, onclick: () => { who = x.uid; draw(); },
        extra: h('div', { class: 'small' }, `手法：${x.techs.map((t) => TECHS[t].name).join('・')}`),
      })))),
    );
  };
  draw();
  return wrap;
}
