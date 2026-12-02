// 世界地図（ステージを選ぶ）。

import { feature } from 'topojson-client';
import land from 'world-atlas/land-110m.json';
import { STAGES } from '../../game/data';
import { allCleared } from '../../game/rules';
import { register, rankStars, topBar, type App } from '../app';
import { heroImg, bgImg } from '../assets';
import { playBgm } from '../audio';
import { h, img, modal, mount } from '../dom';

// 経度 −25〜220（太平洋をまたぐ）、緯度 72〜−22 を切りとる
const VIEW = { x: -25, y: -72, w: 245, h: 94 };
let landPath: string | null = null;

function buildLand(): string {
  if (landPath) return landPath;
  const geo = feature(land as any, (land as any).objects.land) as any;
  const parts: string[] = [];
  const ring = (coords: number[][], dx: number) => coords.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + dx).toFixed(1)} ${(-y).toFixed(1)}`).join('') + 'Z';
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      for (const r of poly) {
        // 南極は描かない
        if (r.every(([, y]: number[]) => y < -60)) continue;
        for (const dx of [0, 360]) parts.push(ring(r, dx));
      }
    }
  }
  landPath = parts.join('');
  return landPath;
}

function worldMap(app: App) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`);
  svg.setAttribute('class', 'worldmap');
  const sea = document.createElementNS(NS, 'rect');
  Object.entries({ x: VIEW.x, y: VIEW.y, width: VIEW.w, height: VIEW.h, class: 'sea' }).forEach(([k, v]) => sea.setAttribute(k, String(v)));
  svg.append(sea);
  for (let lon = -20; lon <= 220; lon += 20) {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1: lon, x2: lon, y1: VIEW.y, y2: VIEW.y + VIEW.h, class: 'grid' }).forEach(([k, v]) => l.setAttribute(k, String(v)));
    svg.append(l);
  }
  for (let lat = -20; lat <= 70; lat += 20) {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1: VIEW.x, x2: VIEW.x + VIEW.w, y1: -lat, y2: -lat, class: 'grid' }).forEach(([k, v]) => l.setAttribute(k, String(v)));
    svg.append(l);
  }
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', buildLand());
  path.setAttribute('class', 'land');
  svg.append(path);
  for (const s of STAGES) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', `pin${app.save.cleared.includes(s.id) ? ' done' : ''}`);
    g.setAttribute('transform', `translate(${s.pos.lon} ${-s.pos.lat})`);
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', '3.2');
    g.append(c);
    const t = document.createElementNS(NS, 'text');
    t.textContent = String(s.id);
    t.setAttribute('y', '1.3');
    g.append(t);
    g.addEventListener('click', () => app.go({ name: 'stage', id: s.id }));
    svg.append(g);
  }
  return svg;
}

register('map', (app: App) => {
  playBgm('map');
  const s = app.save;
  const cards = STAGES.map((st) => {
    const done = s.cleared.includes(st.id);
    const here = s.at === st.id;
    return h('button', { class: `stage-card${done ? ' done' : ''}${here ? ' here' : ''}`, onclick: () => app.go({ name: 'stage', id: st.id }), style: `--bg:url(${bgImg(st.bg)})` },
      h('span', { class: 'sc-no' }, st.id),
      img(heroImg(st.boss.heroId), 'px hero'),
      h('span', { class: 'sc-body' },
        h('b', null, st.name),
        h('small', null, `${st.era}・${st.place}`),
        h('span', { class: 'sc-boss' }, `${st.boss.name}`, h('span', { class: 'sc-diff' }, '難しさ ', rankStars(Math.min(5, st.id <= 2 ? st.id : st.id - 1)))),
      ),
      done ? h('span', { class: 'sc-clear' }, '制覇') : null,
      here ? h('span', { class: 'sc-here' }, 'いまここ') : null,
    );
  });
  mount(app.root,
    topBar('世界地図', `制覇 ${s.cleared.length} / 6・${s.day} 日目・${s.money} GUM`, () => app.go({ name: 'title' })),
    h('div', { class: 'map-wrap' }, worldMap(app)),
    h('p', { class: 'lead-text' }, 'どの時代・どの国から回ってもかまいません。番号は難しさの順の目安です。別の土地へ移ると、着いた日の朝からはじまります。'),
    h('div', { class: 'stage-list' }, cards),
    h('div', { class: 'row foot' },
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'party', back: { name: 'map' } }) }, '仲間'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'kitchen', id: null }) }, '台所'),
      h('button', { class: 'btn ghost', onclick: () => app.go({ name: 'dex', back: { name: 'map' } }) }, '図鑑'),
    ),
  );
  if (allCleared(s) && !sessionStorage.getItem('cuisine.ending')) {
    sessionStorage.setItem('cuisine.ending', '1');
    modal(
      h('h3', null, '6 人の英雄の舌をうならせた！'),
      h('p', null, 'すべてのステージを制覇しました。英雄たちが一堂に会する晩餐会は、これからの更新で開かれます。'),
      h('p', null, '図鑑の料理と伝来の記録を集めきってみましょう。'),
    );
  }
});
