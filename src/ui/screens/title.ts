// ホーム画面と導入。

import { LINE_IDS } from '../../game/data';
import { register, type App } from '../app';
import { playBgm } from '../audio';
import { monsterImg } from '../assets';
import { h, img, modal, mount } from '../dom';
import { freshSave, hasSave, wipeSave } from '../store';

register('title', (app: App) => {
  playBgm('map');
  const parade = h('div', { class: 'parade' }, LINE_IDS.map((l, i) => img(monsterImg(l, ((i % 5) + 1)), 'px mon')));
  const cont = hasSave() && app.save.wins + app.save.cleared.length + app.save.monsters.length > 1;
  mount(app.root,
    h('div', { class: 'title-screen' },
      h('div', { class: 'title-logo' },
        h('small', null, 'My Crypto'),
        h('h1', null, 'Cuisine'),
        h('p', null, '料理の精霊を育て、時代と国をめぐる料理勝負'),
      ),
      parade,
      h('div', { class: 'title-menu' },
        cont
          ? h('button', { class: 'btn big', onclick: () => app.go({ name: 'map' }) }, 'つづきから')
          : h('button', { class: 'btn big', onclick: () => app.go({ name: 'intro' }) }, 'はじめる'),
        cont ? h('button', {
          class: 'btn ghost', onclick: () => {
            const close = modal(
              h('h3', null, 'はじめから遊びますか？'),
              h('p', null, 'いまのセーブ（仲間・持ち物・図鑑）はすべて消えます。'),
              h('div', { class: 'row' },
                h('button', { class: 'btn ghost', onclick: () => close() }, 'やめる'),
                h('button', {
                  class: 'btn danger', onclick: () => {
                    close();
                    wipeSave();
                    app.save = freshSave();
                    app.go({ name: 'intro' });
                  },
                }, '消してはじめる'),
              ),
            );
          },
        }, 'はじめから') : null,
      ),
      h('p', { class: 'fine' }, 'My Crypto Heroes の非公式二次創作です（無料・非営利）。'),
    ),
  );
});

const PAGES: { text: string; art: string }[] = [
  { text: '料理には、生まれた土地と時代の記憶が宿る。', art: 'pancake_r1' },
  { text: '記憶の強い料理は、精霊として目を覚ます。', art: 'ramen_r3' },
  { text: '各地には、影になった料理人がさまよい、勝負を挑んでくる。', art: 'sushi_r4' },
  { text: '精霊とともに時代と国をめぐり、6 人の英雄の舌をうならせよう。', art: 'cake_r5' },
];

register('intro', (app: App) => {
  let i = 0;
  const show = () => {
    const p = PAGES[i];
    mount(app.root,
      h('div', { class: 'intro', onclick: next },
        h('div', { class: 'intro-art' }, img(`monsters/${p.art}.png`, 'px mon')),
        h('p', { class: 'intro-text' }, p.text),
        h('small', { class: 'hint' }, i < PAGES.length - 1 ? 'タップで次へ' : 'タップではじめる'),
      ),
    );
  };
  function next() {
    i++;
    if (i < PAGES.length) show();
    else {
      if (!hasSave()) app.save = freshSave();
      app.go({ name: 'map' });
    }
  }
  show();
});
