// ポケモンのアイコンの位置の表(src/data/pokemon-icons.json)の点検。
// ポケモンをデータに足したあとに npm test を実行すると、アイコンが無い姿があればここで分かる。
// (直し方: npm run icons:build を実行する。それでも無ければ assets/showdown-icons/icon-map.json を確かめる)

import { describe, expect, it } from 'vitest';
import iconData from './pokemon-icons.json';
import { masterData } from './index.ts';

const positions: Record<string, number[] | undefined> = iconData.positions;

describe('ポケモンのアイコン', () => {
  it('アプリで扱うすべての姿(メガシンカ後を含む)にアイコンがある', () => {
    const missing: string[] = [];
    for (const species of masterData.pokemon.values()) {
      for (const id of [species.id, ...species.megaForms.map((form) => form.id)]) {
        if (!positions[id]) missing.push(`${id}(${species.name})`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('位置はシートの中に収まり、40×30 の升目にそろっている', () => {
    const { icon, sheet } = iconData;
    for (const [id, position] of Object.entries(positions)) {
      const [left, top] = position!;
      expect(left % icon.width, id).toBe(0);
      expect(top % icon.height, id).toBe(0);
      expect(left + icon.width <= sheet.width && top + icon.height <= sheet.height, id).toBe(true);
    }
  });

  it('メガシンカ後の姿は、元の姿と違うアイコン', () => {
    expect(positions.garchompmega).not.toEqual(positions.garchomp);
    expect(positions.charizardmegax).not.toEqual(positions.charizardmegay);
  });
});
