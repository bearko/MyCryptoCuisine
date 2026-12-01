// 仲間（連れていく 3 体と、先に出す 1 体を選ぶ）。

import { TECHS } from '../../game/data';
import { MAX_PARTY } from '../../game/rules';
import { expBar, monsterCard, register, topBar, type App, type Route } from '../app';
import { h, mount, toast } from '../dom';

register('party', (app: App, r: { back: Route }) => {
  const s = app.save;
  const draw = () => {
    mount(app.root,
      topBar('仲間', `${s.monsters.length} 体・連れていく ${s.party.length}/${MAX_PARTY}`, () => app.go(r.back)),
      h('p', { class: 'lead-text' }, 'タップで連れていく仲間を選びます（3 体まで）。「先に出す」の仲間が一品勝負に出ます。連れの仲間も、勝つと経験値を半分もらえます。'),
      h('div', { class: 'mlist' }, s.monsters.map((m) => {
        const inParty = s.party.includes(m.uid);
        const leader = s.party[0] === m.uid;
        return monsterCard(m, {
          selected: inParty, leader,
          onclick: () => {
            if (inParty) {
              if (s.party.length === 1) return toast('1 体は連れていく必要があります');
              s.party = s.party.filter((u) => u !== m.uid);
            } else {
              if (s.party.length >= MAX_PARTY) return toast('連れていけるのは 3 体までです');
              s.party.push(m.uid);
            }
            app.commit();
            draw();
          },
          extra: h('div', null,
            expBar(m),
            h('div', { class: 'small' }, `手法：${m.techs.map((t) => TECHS[t].name).join('・')}`),
            inParty && !leader ? h('span', {
              class: 'linkish', onclick: (e: Event) => {
                e.stopPropagation();
                s.party = [m.uid, ...s.party.filter((u) => u !== m.uid)];
                app.commit();
                draw();
              },
            }, '先に出す') : null,
          ),
        });
      })),
    );
  };
  draw();
});
