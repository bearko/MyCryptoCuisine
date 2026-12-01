// 絵と音の場所。マイクリの素材は scripts/sync-assets.mjs が作る catalog.json から。

import catalog from '../generated/catalog.json';
import { INGREDIENTS, LINES, RARITY_NAMES, type LineId } from '../game/data';

type Cat = {
  dishes: Record<string, { id: number; name: string; img: string }[]>;
  itemArt: Record<string, string>;
  heroes: Record<string, { id: number; name: string; rarity: string; img: string }>;
  shadows: Record<string, string>;
  backgrounds: Record<string, string>;
  audio: Record<string, string>;
};
const cat = catalog as Cat;

/** 料理そのものの絵（マイクリの料理エクステンション） */
export const dishImg = (line: LineId, rank: number) => cat.dishes[line][rank - 1].img;
/** そのランクの料理の名前（マイクリの名前をそのまま使う） */
export const dishName = (line: LineId, rank: number) => cat.dishes[line][rank - 1].name;
/** 料理モンスター（精霊）の絵 */
export const monsterImg = (line: LineId, rank: number) => `monsters/${line}_r${rank}.png`;
export const itemImg = (id: string) => (INGREDIENTS[id]?.mch ? cat.itemArt[id] : `items/${id}.png`);
export const heroImg = (heroId: number) => cat.heroes[heroId].img;
export const shadowImg = (name: string) => cat.shadows[name];
export const bgImg = (key: string) => cat.backgrounds[key];
export const audioUrl = (key: string) => cat.audio[key];
export const rarityName = (rank: number) => RARITY_NAMES[rank - 1];
export const lineLabel = (line: LineId) => `${LINES[line].name}の精霊`;
