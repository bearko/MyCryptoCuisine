// 調理の操作（手法ごとの短い手ざわりの遊び）。出来ばえ（完璧・上手・ふつう・失敗）を返す。
// いまは 焼く・煮る・和える・発酵 の 4 つ。ほかの手法は準備中で「ふつう」になる。

import { GRADES, TECHS, type Grade } from '../game/data';
import { se } from './audio';
import { h, wait } from './dom';

const AUTO_KEY = 'mycryptocuisine.autoCook';
export const autoCook = () => localStorage.getItem(AUTO_KEY) === '1';
export const setAutoCook = (v: boolean) => localStorage.setItem(AUTO_KEY, v ? '1' : '0');

export const PLAYABLE = ['yaku', 'niru', 'aeru', 'hakko'];
export const isPlayable = (tech: string) => PLAYABLE.includes(tech);

type Game = (ctx: GameCtx) => Promise<Grade>;

interface GameCtx {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  hint: HTMLElement;
  /** 得意な手法なら判定の幅を広げる倍率 */
  ease: number;
  W: number;
  H: number;
}

/** 調理の操作を出して、出来ばえを返す。おまかせ中・準備中の手法は「ふつう」。 */
export async function runCooking(tech: string, favorite: boolean): Promise<Grade> {
  if (autoCook() || !isPlayable(tech)) return 'normal';
  const W = 320, H = 300;
  const canvas = h('canvas', { width: W * 2, height: H * 2, class: 'cook-canvas' }) as HTMLCanvasElement;
  const g = canvas.getContext('2d')!;
  g.scale(2, 2);
  const hint = h('p', { class: 'cook-hint' });
  const result = h('div', { class: 'cook-result' });
  const wrap = h('div', { class: 'cook-wrap' },
    h('div', { class: 'cook-box' },
      h('div', { class: 'cook-title' }, h('b', null, TECHS[tech].name), favorite ? h('span', { class: 'badge ok' }, '得意な手法：判定ゆるめ') : null),
      hint, canvas, result,
    ),
  );
  document.body.append(wrap);
  const grade = await GAMES[tech]({ canvas, g, hint, ease: favorite ? 1.5 : 1, W, H });
  result.textContent = GRADES[grade].name + (grade === 'perfect' ? '！' : grade === 'miss' ? '……' : '');
  result.className = `cook-result show ${grade}`;
  se(grade === 'miss' ? 'lose' : 'hit', 0.4);
  await wait(800);
  wrap.remove();
  return grade;
}

/** 押した・離したを拾う（マウスもタッチも） */
function pointer(canvas: HTMLCanvasElement) {
  const st = { down: false, x: 0, y: 0, taps: 0 };
  const pos = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    st.x = ((e.clientX - r.left) / r.width) * 320;
    st.y = ((e.clientY - r.top) / r.height) * 300;
  };
  canvas.addEventListener('pointerdown', (e) => { st.down = true; st.taps++; pos(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => { pos(e); });
  canvas.addEventListener('pointerup', () => { st.down = false; });
  canvas.addEventListener('pointercancel', () => { st.down = false; });
  return st;
}

const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function mix(c1: number[], c2: number[], t: number) {
  return `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;
}

function stove(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = '#2c1a10';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#3b2416';
  for (let x = 0; x < W; x += 20) g.fillRect(x, 0, 1, H);
}

// ---------------------------------------------------------------- 焼く：焼き色がちょうどの瞬間にひっくり返す
const yaku: Game = async ({ canvas, g, hint, ease, W, H }) => {
  hint.textContent = 'こんがりきつね色になった瞬間にタップして、ひっくり返す！';
  const p = pointer(canvas);
  const dur = 3200;
  const t0 = performance.now();
  const perfect = [0.6 - 0.05 * ease, 0.6 + 0.05 * ease];
  const good = [0.6 - 0.11 * ease, 0.6 + 0.11 * ease];
  const pale = [243, 227, 181], gold = [214, 150, 58], burnt = [70, 38, 18];
  let v = 0;
  while (true) {
    v = (performance.now() - t0) / dur;
    if (p.taps > 0 || v >= 1) break;
    stove(g, W, H);
    // フライパン
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(W / 2, 150, 120, 84, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#333'; g.fillRect(W / 2 + 110, 140, 70, 16);
    // 生地（下の面の焼き色をふちに見せる）
    const col = v < 0.6 ? mix(pale, gold, v / 0.6) : mix(gold, burnt, (v - 0.6) / 0.4);
    g.fillStyle = col; g.beginPath(); g.ellipse(W / 2, 148, 82, 56, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = mix(pale, [240, 215, 160], Math.min(1, v)); g.beginPath(); g.ellipse(W / 2, 143, 74, 49, 0, 0, Math.PI * 2); g.fill();
    // 焼き色のものさし
    const bx = 30, by = 260, bw = W - 60;
    for (let i = 0; i < bw; i++) { const t = i / bw; g.fillStyle = t < 0.6 ? mix(pale, gold, t / 0.6) : mix(gold, burnt, (t - 0.6) / 0.4); g.fillRect(bx + i, by, 1, 14); }
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(bx + bw * perfect[0], by - 3, bw * (perfect[1] - perfect[0]), 20);
    g.fillStyle = '#fff'; g.fillRect(bx + bw * v - 1, by - 8, 3, 30);
    // 湯気
    if (v > 0.8) { g.fillStyle = 'rgba(80,60,50,0.5)'; for (let k = 0; k < 4; k++) g.fillRect(W / 2 - 40 + k * 26, 90 - ((performance.now() / 8 + k * 30) % 60), 6, 14); }
    await frame();
  }
  if (p.taps === 0) return 'miss';
  return v >= perfect[0] && v <= perfect[1] ? 'perfect' : v >= good[0] && v <= good[1] ? 'good' : Math.abs(v - 0.6) < 0.22 ? 'normal' : 'miss';
};

// ---------------------------------------------------------------- 煮る：長押しで火加減を保つ
const niru: Game = async ({ canvas, g, hint, ease, W, H }) => {
  hint.textContent = '長押しで火を強く、離すと弱く。ぐつぐつを白い帯の中に保とう（吹きこぼすと失敗）。';
  const p = pointer(canvas);
  const dur = 4000;
  const band = [0.45, 0.68];
  const pad = 0.06 * ease;
  let heat = 0.2, inP = 0, inG = 0, over = 0, last = performance.now();
  const t0 = last;
  while (performance.now() - t0 < dur) {
    const now = performance.now();
    const dt = (now - last) / 1000; last = now;
    heat = Math.max(0, Math.min(1, heat + (p.down ? 0.55 : -0.4) * dt));
    const lv = heat + Math.sin(now / 90) * 0.02;
    if (lv >= band[0] - pad / 2 && lv <= band[1] + pad / 2) inP += dt;
    if (lv >= band[0] - pad * 1.6 && lv <= band[1] + pad * 1.6) inG += dt;
    if (lv > 0.93) over += dt; else over = Math.max(0, over - dt);
    if (over > 0.25) { hint.textContent = '吹きこぼれた！'; return 'miss'; }
    stove(g, W, H);
    // 炎
    const fl = 10 + heat * 40;
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#ffb02e' : '#ff6a1a'; g.beginPath(); g.moveTo(90 + k * 24, 250); g.lineTo(102 + k * 24, 250 - fl * (0.7 + 0.3 * Math.sin(now / 60 + k))); g.lineTo(114 + k * 24, 250); g.fill(); }
    // 鍋
    g.fillStyle = '#555'; g.fillRect(70, 110, 180, 120); g.fillStyle = '#777'; g.fillRect(60, 104, 200, 12);
    g.fillStyle = '#c98a4a'; g.fillRect(76, 124, 168, 20);
    // 泡
    const n = Math.floor(lv * 14);
    for (let k = 0; k < n; k++) { const x = 84 + ((k * 37 + now / 7) % 150); const y = 128 - ((now / (6 + k)) % (10 + lv * 40)); g.fillStyle = '#f3e3c4'; g.beginPath(); g.arc(x, y, 3 + lv * 3, 0, Math.PI * 2); g.fill(); }
    // ものさし（右）
    const gx = 286, gy = 40, gh = 200;
    g.fillStyle = '#111'; g.fillRect(gx, gy, 16, gh);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(gx, gy + gh * (1 - band[1]), 16, gh * (band[1] - band[0]));
    g.fillStyle = lv > 0.85 ? '#ff4a3a' : '#ffd25a'; g.fillRect(gx - 4, gy + gh * (1 - lv) - 2, 24, 4);
    g.fillStyle = '#f6ecd6'; g.font = '12px sans-serif'; g.fillText(`${(4 - (now - t0) / 1000).toFixed(1)}`, 14, 24);
    await frame();
  }
  const rP = inP / (dur / 1000), rG = inG / (dur / 1000);
  return rP >= 0.62 ? 'perfect' : rG >= 0.6 ? 'good' : rG >= 0.3 ? 'normal' : 'miss';
};

// ---------------------------------------------------------------- 和える：ボウルの中を円を描いてなぞる
const aeru: Game = async ({ canvas, g, hint, ease, W, H }) => {
  hint.textContent = 'ボウルの中を、ぐるぐる円を描いてなぞって和えよう（4 秒）。';
  const p = pointer(canvas);
  const dur = 4000;
  const cx = W / 2, cy = 150, R = 110;
  let total = 0, prev: number | null = null;
  const t0 = performance.now();
  while (performance.now() - t0 < dur) {
    if (p.down) {
      const dx = p.x - cx, dy = p.y - cy, r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      if (r > R * 0.3 && r < R * 1.1) {
        if (prev !== null) { let d = a - prev; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; total += Math.abs(d) < 1 ? d : 0; }
        prev = a;
      } else prev = null;
    } else prev = null;
    const turns = Math.abs(total) / (Math.PI * 2);
    stove(g, W, H);
    g.fillStyle = '#e9e2d0'; g.beginPath(); g.arc(cx, cy, R + 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#cfc5ad'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    // 具（回した分だけ回る）
    const cols = ['#6aa84f', '#e8c23a', '#c2412d', '#f3e3c4', '#3f7a2c'];
    for (let k = 0; k < 18; k++) {
      const ang = k * 2.1 + total * (0.6 + (k % 3) * 0.2);
      const rr = 20 + ((k * 23) % 70);
      g.fillStyle = cols[k % cols.length];
      g.fillRect(cx + Math.cos(ang) * rr - 5, cy + Math.sin(ang) * rr - 3, 10, 6);
    }
    g.fillStyle = '#f6ecd6'; g.font = '16px sans-serif'; g.fillText(`${turns.toFixed(1)} 回`, 14, 28);
    g.font = '12px sans-serif'; g.fillText(`${(4 - (performance.now() - t0) / 1000).toFixed(1)}`, W - 40, 28);
    await frame();
  }
  const turns = Math.abs(total) / (Math.PI * 2);
  const need = 3 / ease ** 0.5;
  return turns >= need ? 'perfect' : turns >= need * 0.66 ? 'good' : turns >= need * 0.33 ? 'normal' : 'miss';
};

// ---------------------------------------------------------------- 発酵：泡がぷくぷく立ちはじめたら止める
const hakko: Game = async ({ canvas, g, hint, ease, W, H }) => {
  hint.textContent = '甕の中で泡がぷくぷく続けて立ちはじめたら、タップして止めよう。早すぎると失敗。';
  const p = pointer(canvas);
  const start = 1200 + Math.random() * 2000;
  const t0 = performance.now();
  const fakes = [400 + Math.random() * 600];
  let tap = -1;
  while (true) {
    const t = performance.now() - t0;
    if (p.taps > 0) { tap = t; break; }
    if (t > start + 2000) break;
    stove(g, W, H);
    // 甕
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(W / 2, 170, 100, 110, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a341c'; g.fillRect(W / 2 - 70, 60, 140, 20);
    g.fillStyle = '#d9b27a'; g.beginPath(); g.ellipse(W / 2, 96, 76, 18, 0, 0, Math.PI * 2); g.fill();
    // 泡
    const going = t > start;
    const bubbles = going ? 10 : fakes.some((f) => t > f && t < f + 300) ? 1 : 0;
    for (let k = 0; k < bubbles; k++) {
      const x = W / 2 - 60 + ((k * 41 + t / 5) % 120);
      const y = 100 - ((t / 4 + k * 17) % 22);
      g.fillStyle = '#fff6df'; g.beginPath(); g.arc(x, y, going ? 4 : 2, 0, Math.PI * 2); g.fill();
    }
    if (going) { g.fillStyle = '#f6ecd6'; g.font = '14px sans-serif'; g.fillText('ぷくぷく', W / 2 + 70, 80 + Math.sin(t / 80) * 3); }
    await frame();
  }
  if (tap < 0) return 'miss';
  if (tap < start) { hint.textContent = 'まだ早かった！'; return 'miss'; }
  const d = tap - start;
  return d <= 350 * ease ? 'perfect' : d <= 800 * ease ? 'good' : d <= 1500 ? 'normal' : 'miss';
};

const GAMES: Record<string, Game> = { yaku, niru, aeru, hakko };
