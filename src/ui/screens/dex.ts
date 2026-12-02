// 図鑑：料理・伝来の記録・素材・調理手法。

import { INGREDIENTS, LINE_IDS, LINES, RECORDS, TECHS, TRAITS, stageOf } from '../../game/data';
import { register, topBar, type App, type Route } from '../app';
import { dishImg, dishName, itemImg, monsterImg, rarityName } from '../assets';
import { h, img, modal, mount } from '../dom';

type Tab = 'dish' | 'record' | 'item' | 'tech';

register('dex', (app: App, r: { back: Route; tab?: Tab }) => {
  const s = app.save;
  const tab: Tab = r.tab ?? 'dish';
  const tabs = h('div', { class: 'tabs' }, (['dish', 'record', 'item', 'tech'] as Tab[]).map((t) => h('button', {
    class: `tab${t === tab ? ' sel' : ''}`, onclick: () => app.go({ name: 'dex', back: r.back, tab: t }),
  }, { dish: '料理', record: '伝来の記録', item: '素材', tech: '手法' }[t])));
  let body: Node;
  if (tab === 'dish') {
    body = h('div', null,
      h('p', { class: 'lead-text' }, `仲間にした料理 ${s.dex.length} / ${LINE_IDS.length * 5}`),
      ...LINE_IDS.map((l) => h('section', { class: 'panel' },
        h('h3', null, `${LINES[l].name}（${LINES[l].beast}）`),
        h('div', { class: 'dex-row' }, [1, 2, 3, 4, 5].map((rank) => {
          const seen = s.dex.includes(`${l}:${rank}`);
          return h('button', {
            class: `dex-cell${seen ? '' : ' unknown'}`, onclick: () => {
              if (!seen) return;
              modal(
                h('div', { class: 'pv' }, img(dishImg(l, rank), 'px'), h('span', { class: 'arrow' }, '→'), img(monsterImg(l, rank), 'px mon')),
                h('h3', null, dishName(l, rank)),
                h('p', null, `${rarityName(rank)}・${LINES[l].name}の精霊（${LINES[l].beast}）`),
                h('p', { class: 'small' }, `生まれつきの特性：${LINES[l].native.map((t) => TRAITS[t].name).join('・')}`),
              );
            },
          }, img(monsterImg(l, rank), 'px mon'), h('small', null, seen ? dishName(l, rank) : '？？？'));
        })),
      )),
    );
  } else if (tab === 'record') {
    body = h('div', null,
      h('p', { class: 'lead-text' }, `別の土地の素材や手法を持ちこんで使うと、食の伝来の記録が開きます。${s.records.length} / ${RECORDS.length}`),
      ...RECORDS.map((rec) => {
        const open = s.records.includes(rec.id);
        return h('section', { class: `panel record${open ? '' : ' locked'}` },
          h('h3', null, open ? rec.title : '？？？'),
          h('p', null, open ? rec.text : `ヒント：${stageOf(rec.at).name}で、ほかの土地のものを使うと……`),
        );
      }),
    );
  } else if (tab === 'item') {
    const ids = Object.keys(INGREDIENTS);
    body = h('div', null,
      h('p', { class: 'lead-text' }, `手に入れた素材 ${s.seenItems.length} / ${ids.length}`),
      h('div', { class: 'dex-items' }, ids.map((id) => {
        const d = INGREDIENTS[id];
        const seen = s.seenItems.includes(id);
        return h('div', { class: `dex-item${seen ? '' : ' unknown'}` },
          img(itemImg(id), 'px'),
          h('div', null,
            h('b', null, seen ? d.name : '？？？'),
            h('small', null, d.stage ? stageOf(d.stage).name : 'どこでも', '・', TRAITS[d.trait].name),
            seen && d.tip ? h('p', null, d.tip) : null,
            d.cues ? h('p', { class: 'howto' }, s.cues.includes(id) ? `見分け方：${d.cues.howto}` : '見分け方：まだ知らない（使うと覚える）') : null,
          ),
        );
      })),
    );
  } else {
    const ids = Object.keys(TECHS);
    body = h('div', null,
      h('p', { class: 'lead-text' }, `覚えた調理手法 ${s.techs.length} / ${ids.length}`),
      h('div', { class: 'dex-items' }, ids.map((id) => {
        const t = TECHS[id];
        const seen = s.techs.includes(id);
        return h('div', { class: `dex-item${seen ? '' : ' unknown'}` },
          h('span', { class: 'tech-badge' }, seen ? t.name : '？'),
          h('div', null,
            h('b', null, seen ? t.name : '？？？'),
            h('small', null, t.stage ? stageOf(t.stage).name : 'はじめから', '・', TRAITS[t.trait].name),
            seen && t.tip ? h('p', null, t.tip) : null,
          ),
        );
      })),
    );
  }
  mount(app.root, topBar('図鑑', null, () => app.go(r.back)), tabs, body);
});
