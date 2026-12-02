// 朝の市場（目利きして仕入れる）。

import { ECONOMY, INGREDIENTS, QUALITY, stageOf, TRAITS } from '../../game/data';
import { BASICS, buyBasic, buyLot, itemKeys, knowsQuality, parseKey, startNight, upgradeBasket, ECONOMY_NOTE } from '../../game/rules';
import { qualityBadge, register, topBar, type App } from '../app';
import { itemImg, itemQClass } from '../assets';
import { se } from '../audio';
import { h, img, mount, toast } from '../dom';
import { statusBar } from './stage';

register('market', (app: App, r: { id: number }) => {
  const st = stageOf(r.id);
  const s = app.save;
  const draw = () => {
    const stalls = s.market.map((lot, i) => {
      const def = INGREDIENTS[lot.id];
      const known = knowsQuality(s, lot.id);
      const liked = st.likes.includes(def.trait), disliked = st.dislikes.includes(def.trait);
      const cue = def.cues ? def.cues[lot.q] : null;
      return h('button', {
        class: 'lot', disabled: lot.price > s.money, onclick: () => {
          const err = buyLot(s, i);
          if (err) return toast(err);
          se('get', 0.4);
          app.commit();
          draw();
        },
      },
        img(itemImg(lot.id, lot.q), `px${itemQClass(lot.id, lot.q)}`),
        h('b', null, def.name),
        h('span', null, h('span', { class: `chip${liked ? ' like' : disliked ? ' dislike' : ''}`, style: `--c:${TRAITS[def.trait].color}` }, TRAITS[def.trait].name), ' ', qualityBadge(lot.q, known)),
        h('span', { class: 'price' }, `${lot.price} GUM`),
        cue ? h('span', { class: `cue${known ? '' : ' unknown'}` }, known ? `${cue}（${QUALITY[lot.q].name}）` : '見分け方をまだ知らない（絵をよく見よう）') : null,
      );
    });
    const basket = itemKeys(s).flatMap((k) => Array(s.items[k]).fill(k));
    const nextPrice = ECONOMY.basketPrice[s.basketLv];
    mount(app.root,
      topBar('朝の市場', st.name, () => app.go({ name: 'stage', id: st.id })),
      statusBar(s),
      h('p', { class: 'lead-text' }, '同じ素材でも、上物・並・いまいちがまじっています。見分け方は、使ってみると図鑑に入り、次から質が分かります。'),
      h('div', { class: 'stalls' }, stalls.length ? stalls : h('p', { class: 'small' }, '今朝の品は売り切れた。')),
      h('section', { class: 'panel' },
        h('h3', null, `いつでも買える基本の素材（並・${ECONOMY.basicPrice} GUM）`),
        h('div', { class: 'row', style: 'padding:0' }, BASICS.map((id) => h('button', {
          class: 'btn ghost', onclick: () => { const e = buyBasic(s, id); if (e) return toast(e); app.commit(); draw(); },
        }, `${INGREDIENTS[id].name}を買う`))),
      ),
      h('section', { class: 'panel' },
        h('h3', null, 'かごの中'),
        h('div', { class: 'basket' }, basket.length ? basket.map((k) => { const { id, q } = parseKey(k); return img(itemImg(id, q), `px${itemQClass(id, q)}`); }) : h('span', { class: 'small' }, 'からっぽ')),
        nextPrice !== undefined ? h('button', {
          class: 'btn ghost', style: 'margin-top:8px;width:100%', onclick: () => { const e = upgradeBasket(s); if (e) return toast(e); se('get'); app.commit(); draw(); },
        }, `かごを大きくする（${ECONOMY.basket[s.basketLv]}→${ECONOMY.basket[s.basketLv + 1]}・${nextPrice} GUM）`) : h('p', { class: 'small' }, 'かごはいちばん大きい。'),
        h('p', { class: 'small' }, ECONOMY_NOTE),
      ),
      h('div', { class: 'row foot' },
        h('button', { class: 'btn big', onclick: () => { startNight(s); app.commit(); app.go({ name: 'stage', id: st.id }); } }, '仕入れを終えて、夜へ'),
      ),
    );
  };
  draw();
});
