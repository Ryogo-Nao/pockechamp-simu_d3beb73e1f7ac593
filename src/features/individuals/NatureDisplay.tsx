// 性格の行の右に出す値。上がる能力と下がる能力を、色と矢印で見分ける。

import type { NatureData } from '../../data/index.ts';
import { STAT_LABELS } from '../../domain/stats.ts';

export default function NatureDisplay({ nature }: { nature: NatureData | undefined }) {
  if (!nature) return null;
  return (
    <span className="nature-display">
      <span>{nature.name}</span>
      {nature.up !== null && nature.down !== null ? (
        <>
          <span className="nature-up">{STAT_LABELS[nature.up]}↑</span>
          <span className="nature-down">{STAT_LABELS[nature.down]}↓</span>
        </>
      ) : (
        <span>補正なし</span>
      )}
    </span>
  );
}
