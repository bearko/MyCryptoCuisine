// ステージ（その土地の拠点）。

import { stageOf, TRAITS } from '../../game/data';
import { partyMonsters, stageUniques, hasUnique, MAX_PARTY } from '../../game/rules';
import { register, topBar, traitChip, type App } from '../app';
import { bgImg, heroImg } from '../assets';
import { playBgm } from '../audio';
import { h, img, mount, toast } from '../dom';

register('stage', (app: App, r: { id: number }) => {
  playBgm('stage');
  const st = stageOf(r.id);
  const s = app.save;
  const party = partyMonsters(s);
  const done = s.cleared.includes(st.id);
  const uniques = stageUniques(st);
  const got = uniques.filter((u) => hasUnique(s, u)).length;
  mount(app.root,
    topBar(st.name, `${st.era}・${st.place}`, () => app.go({ name: 'map' })),
    h('div', { class: 'stage-hero', style: `--bg:url(${bgImg(st.bg)})` },
      img(heroImg(st.boss.heroId), 'px boss-face'),
      h('div', { class: 'stage-hero-body' },
        h('b', null, st.boss.name, done ? h('span', { class: 'badge' }, '制覇') : null),
        h('p', null, st.boss.story),
      ),
    ),
    h('section', { class: 'panel' },
      h('h3', null, 'この土地の舌'),
      h('p', { class: 'small' }, '野生の料理人との勝負も、ボスとの対決も、この好みで審査されます。'),
      h('div', { class: 'tongue' },
        h('span', null, '好き '), st.likes.map((t) => traitChip(t, 'like')),
        h('span', null, '　苦手 '), st.dislikes.map((t) => traitChip(t, 'dislike')),
      ),
    ),
    h('div', { class: 'stage-actions' },
      h('button', {
        class: 'btn big', onclick: () => {
          if (!party.length) return toast('仲間がいません');
          app.go({ name: 'battle', id: st.id });
        },
      }, '野生の料理人を探す'),
      h('button', {
        class: `btn big boss${party.length < MAX_PARTY ? ' locked' : ''}`, onclick: () => {
          if (party.length < MAX_PARTY) return toast('コース料理には仲間が 3 体必要です');
          app.go({ name: 'boss', id: st.id });
        },
      }, `${st.boss.name}にコース対決を挑む`, party.length < MAX_PARTY ? h('small', null, `仲間 ${party.length}/3`) : null),
    ),
    h('p', { class: 'small center' }, `この土地の器具・レシピ・手法 ${got} / ${uniques.length}`),
    h('div', { class: 'row foot' },
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'kitchen', id: st.id }) }, '台所'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'party', back: { name: 'stage', id: st.id } }) }, '仲間'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'dex', back: { name: 'stage', id: st.id } }) }, '図鑑'),
    ),
  );
  void TRAITS;
});
