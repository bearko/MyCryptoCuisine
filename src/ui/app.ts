// 画面の切りかえと、どの画面からも使う部品。

import { COURSES, INGREDIENTS, LINES, QUALITY, TECHS, TRAITS, type Quality, type TraitId } from '../game/data';
import { expNeed, knowsQuality, levelCap, parseKey, stat, type Monster, type Save } from '../game/rules';
import { dishName, itemImg, itemQClass, monsterImg, rarityName } from './assets';
import { setSound, soundOn } from './audio';
import { h, img } from './dom';
import { persist } from './store';

export type Route =
  | { name: 'title' }
  | { name: 'intro' }
  | { name: 'map' }
  | { name: 'stage'; id: number }
  | { name: 'market'; id: number }
  | { name: 'battle'; id: number }
  | { name: 'boss'; id: number }
  | { name: 'kitchen'; id: number | null; tab?: 'cook' | 'breed' | 'teach' }
  | { name: 'party'; back: Route }
  | { name: 'dex'; back: Route; tab?: 'dish' | 'record' | 'item' | 'tech' };

export interface App {
  root: HTMLElement;
  save: Save;
  go(r: Route): void;
  commit(): void;
}

type Screen = (app: App, r: any) => void;
const screens = new Map<string, Screen>();
export const register = (name: Route['name'], s: Screen) => screens.set(name, s);

export function createApp(root: HTMLElement, save: Save): App {
  const app: App = {
    root,
    save,
    go(r) {
      const s = screens.get(r.name);
      if (!s) throw new Error(`no screen ${r.name}`);
      s(app, r);
    },
    commit() {
      persist(app.save);
    },
  };
  return app;
}

// ---------------------------------------------------------------- 部品

export function topBar(title: string, sub: string | null, onBack: (() => void) | null) {
  const sound = h('button', { class: 'icon-btn', 'aria-label': '音', title: '音の入り切り' }, soundOn() ? '音 ON' : '音 OFF');
  sound.addEventListener('click', () => {
    setSound(!soundOn());
    sound.textContent = soundOn() ? '音 ON' : '音 OFF';
  });
  return h('header', { class: 'topbar' },
    onBack ? h('button', { class: 'icon-btn back', onclick: onBack }, '‹ もどる') : h('span', { class: 'spacer' }),
    h('div', { class: 'tb-title' }, h('b', null, title), sub ? h('small', null, sub) : null),
    sound,
  );
}

export function traitChip(t: TraitId, mark?: 'like' | 'dislike' | null) {
  const cls = `chip${mark === 'like' ? ' like' : mark === 'dislike' ? ' dislike' : ''}`;
  return h('span', { class: cls, style: `--c:${TRAITS[t].color}` }, TRAITS[t].name);
}

export function traitChips(ts: TraitId[], likes: TraitId[] = [], dislikes: TraitId[] = []) {
  return h('span', { class: 'chips' }, ts.map((t) => traitChip(t, likes.includes(t) ? 'like' : dislikes.includes(t) ? 'dislike' : null)));
}

export function rankStars(rank: number) {
  return h('span', { class: `stars r${rank}`, title: rarityName(rank) }, '★'.repeat(rank));
}

export function monsterName(m: Pick<Monster, 'line' | 'rank'>) {
  return dishName(m.line, m.rank);
}

/** 料理モンスターの札（小） */
export function monsterCard(m: Monster, opts: { likes?: TraitId[]; dislikes?: TraitId[]; selected?: boolean; leader?: boolean; onclick?: () => void; extra?: Node } = {}) {
  const capped = m.level >= levelCap(m.rank);
  return h('button', { class: `mcard${opts.selected ? ' sel' : ''}`, onclick: opts.onclick, type: 'button' },
    h('div', { class: `mcard-art r${m.rank}` }, img(monsterImg(m.line, m.rank), 'px mon')),
    h('div', { class: 'mcard-body' },
      h('div', { class: 'mcard-name' }, opts.leader ? h('span', { class: 'lead' }, '先') : null, monsterName(m)),
      h('div', { class: 'mcard-sub' }, rankStars(m.rank), ` ${LINES[m.line].beast}・${COURSES[LINES[m.line].course]}`),
      h('div', { class: 'mcard-lv' }, `Lv ${m.level}${capped ? '（上限）' : ''}`, m.bonus ? h('span', { class: 'bonus' }, ` 素質+${m.bonus}%`) : null),
      h('div', { class: 'mcard-stats' }, `味 ${stat(m, 'taste')}　技 ${stat(m, 'craft')}`),
      traitChips(m.traits, opts.likes, opts.dislikes),
      opts.extra ?? null,
    ),
  );
}

export function expBar(m: Monster) {
  const capped = m.level >= levelCap(m.rank);
  const pct = capped ? 100 : Math.round((m.exp / expNeed(m.level)) * 100);
  return h('div', { class: 'bar exp' }, h('i', { style: `width:${pct}%` }));
}

export function techLabel(id: string) {
  const t = TECHS[id];
  return `${t.name}（${t.stat === 'taste' ? '味' : '技'}×${t.power.toFixed(2)}）`;
}

/** かごの素材の札。key は「素材 ID@質」。見分け方を知らない素材は質を「？」で出す。 */
export function itemTile(save: Save, key: string, count: number | null, opts: { onclick?: () => void; selected?: boolean; dim?: boolean; likes?: TraitId[]; dislikes?: TraitId[] } = {}) {
  const { id, q } = parseKey(key);
  const def = INGREDIENTS[id];
  const known = knowsQuality(save, id);
  const mark = opts.likes?.includes(def.trait) ? ' like' : opts.dislikes?.includes(def.trait) ? ' dislike' : '';
  return h('button', { class: `item${opts.selected ? ' sel' : ''}${opts.dim ? ' dim' : ''}`, onclick: opts.onclick, type: 'button' },
    img(itemImg(id, q), `px${itemQClass(id, q)}`),
    h('span', { class: 'item-name' }, def.name),
    count !== null ? h('span', { class: 'item-count' }, `×${count}`) : null,
    qualityBadge(q, known),
    h('span', { class: `item-trait${mark}`, style: `--c:${TRAITS[def.trait].color}` }, TRAITS[def.trait].name),
  );
}

export function qualityBadge(q: Quality, known: boolean) {
  return h('span', { class: `qbadge q${known ? q : 0}` }, known ? QUALITY[q].name : '質？');
}

export function section(title: string, ...children: (Node | null)[]) {
  return h('section', { class: 'panel' }, h('h3', null, title), ...children);
}
