// セーブ（ブラウザの localStorage）。

import { newSave, type Save } from '../game/rules';

const KEY = 'mycryptocuisine.save.v1';

export function hasSave(): boolean {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    return s.v === 1 ? s : null;
  } catch {
    return null;
  }
}

export function persist(save: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 容量不足などは無視 */ }
}

export function freshSave(): Save {
  const s = newSave();
  persist(s);
  return s;
}

export function wipeSave() {
  try { localStorage.removeItem(KEY); } catch { /* */ }
}
