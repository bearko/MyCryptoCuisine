// BGM と効果音（マイクリの音源）。はじめは消音で、右上のボタンで鳴らす。

import { audioUrl } from './assets';

const KEY = 'mycryptocuisine.sound';
let on = localStorage.getItem(KEY) === '1';
let bgm: HTMLAudioElement | null = null;
let current = '';

export const soundOn = () => on;

export function setSound(v: boolean) {
  on = v;
  localStorage.setItem(KEY, v ? '1' : '0');
  if (!on) bgm?.pause();
  else if (current) playBgm(current, true);
}

export function playBgm(key: string, force = false) {
  if (current === key && !force && bgm && !bgm.paused) return;
  current = key;
  if (!on) return;
  bgm?.pause();
  bgm = new Audio(audioUrl(key));
  bgm.loop = true;
  bgm.volume = 0.35;
  void bgm.play().catch(() => {});
}

export function se(key: string, volume = 0.6) {
  if (!on) return;
  const a = new Audio(audioUrl(key));
  a.volume = volume;
  void a.play().catch(() => {});
}
