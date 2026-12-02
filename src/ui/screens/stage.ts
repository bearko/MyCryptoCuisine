// ステージの拠点。朝は市場、夜は屋台で勝負。

import { stageOf } from '../../game/data';
import {
  basketCap, basketCount, hasUnique, MAX_PARTY, partyMonsters, startMorning, startNight, stageUniques, type Save,
} from '../../game/rules';
import { register, topBar, traitChip, type App } from '../app';
import { bgImg, heroImg } from '../assets';
import { playBgm } from '../audio';
import { h, img, mount, toast } from '../dom';

export function statusBar(save: Save) {
  return h('div', { class: 'status-bar' },
    h('span', null, h('b', null, `${save.day} 日目`), ' ', h('span', { class: `phase ${save.phase}` }, save.phase === 'morning' ? '朝' : '夜')),
    h('span', null, h('b', null, save.money), ' GUM'),
    h('span', null, 'かご ', h('b', null, `${basketCount(save)}/${basketCap(save)}`)),
  );
}

/** そのステージに着く（別の土地から来たら 1 日たって朝になる） */
export function arrive(app: App, id: number) {
  const s = app.save;
  if (s.at === id) return;
  const rations = startMorning(s, id, Math.random);
  app.commit();
  toast(`${s.day} 日目の朝、${stageOf(id).name}に着いた${rations ? `（まかないの素材を ${rations} つもらった）` : ''}`);
}

register('stage', (app: App, r: { id: number }) => {
  arrive(app, r.id);
  const st = stageOf(r.id);
  const s = app.save;
  playBgm(s.phase === 'morning' ? 'map' : 'stage');
  const party = partyMonsters(s);
  const done = s.cleared.includes(st.id);
  const uniques = stageUniques(st);
  const got = uniques.filter((u) => hasUnique(s, u)).length;
  const enough = basketCount(s) >= 3;

  const morning = h('div', { class: 'stage-actions' },
    h('button', { class: 'btn big', onclick: () => app.go({ name: 'market', id: st.id }) }, '市場で仕入れる'),
    h('button', {
      class: 'btn ghost', onclick: () => { startNight(s); app.commit(); app.go({ name: 'stage', id: st.id }); },
    }, '仕入れを終えて、夜にする'),
  );
  const night = h('div', { class: 'stage-actions' },
    h('div', { class: 'night-scene' }, h('p', null, '夜の屋台に、影になった料理人たちが勝負を挑みにやって来る。1 皿ごとに、かごの素材を 1 つ使う。')),
    h('button', {
      class: 'btn big', onclick: () => {
        if (!party.length) return toast('仲間がいません');
        if (!enough) return toast('かごの素材が 3 つ必要です。朝の市場で仕入れよう');
        app.go({ name: 'battle', id: st.id });
      },
    }, '屋台で勝負を待つ', h('small', null, `（素材 3 つ）`)),
    h('button', {
      class: `btn big boss${party.length < MAX_PARTY || !enough ? ' locked' : ''}`, onclick: () => {
        if (party.length < MAX_PARTY) return toast('コース料理には仲間が 3 体必要です');
        if (!enough) return toast('コース料理には素材が 3 つ必要です');
        app.go({ name: 'boss', id: st.id });
      },
    }, `${st.boss.name}にコース対決を挑む`, party.length < MAX_PARTY ? h('small', null, `仲間 ${party.length}/3`) : null),
    h('button', {
      class: 'btn ghost', onclick: () => {
        const n = startMorning(s, st.id, Math.random);
        app.commit();
        toast(`${s.day} 日目の朝になった${n ? `（まかないの素材を ${n} つもらった）` : ''}`);
        app.go({ name: 'stage', id: st.id });
      },
    }, '店じまいして、朝を待つ'),
  );

  mount(app.root,
    topBar(st.name, `${st.era}・${st.place}`, () => app.go({ name: 'map' })),
    statusBar(s),
    h('div', { class: 'stage-hero', style: `--bg:url(${bgImg(st.bg)})` },
      img(heroImg(st.boss.heroId), 'px boss-face'),
      h('div', { class: 'stage-hero-body' },
        h('b', null, st.boss.name, done ? h('span', { class: 'badge' }, '制覇') : null),
        h('p', null, st.boss.story),
      ),
    ),
    h('section', { class: 'panel' },
      h('h3', null, 'この土地の舌'),
      h('div', { class: 'tongue' },
        h('span', null, '好き '), st.likes.map((t) => traitChip(t, 'like')),
        h('span', null, '　苦手 '), st.dislikes.map((t) => traitChip(t, 'dislike')),
      ),
    ),
    s.phase === 'morning' ? morning : night,
    h('p', { class: 'small center' }, `この土地の器具・レシピ・手法 ${got} / ${uniques.length}`),
    h('div', { class: 'row foot' },
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'kitchen', id: st.id }) }, '台所'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'party', back: { name: 'stage', id: st.id } }) }, '仲間'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'dex', back: { name: 'stage', id: st.id } }) }, '図鑑'),
    ),
  );
});
