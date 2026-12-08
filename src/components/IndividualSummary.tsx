// 個体1体ぶんの要約(名前・タイプ・性格・特性・持ち物・実数値・技)。
// 個体の一覧と、チームの画面の両方で使う。

import type { ReactNode } from 'react';
import { buildBattler } from '../calc/battler.ts';
import type { MasterData } from '../data/index.ts';
import type { Individual } from '../domain/individual.ts';
import { STAT_KEYS } from '../domain/stats.ts';
import PokeIcon from './PokeIcon.tsx';
import TypeChips from './TypeChips.tsx';

interface Props {
  individual: Individual;
  data: MasterData;
  /** true のとき、名前と「タイプ / 実数値」の2行だけの短い表示にする */
  compact?: boolean;
  /** 名前の行の最後に付けるもの(「›」など) */
  trailing?: ReactNode;
}

export default function IndividualSummary({ individual, data, compact = false, trailing }: Props) {
  const species = data.pokemon.get(individual.speciesId);
  const speciesName = species?.name ?? '不明なポケモン';

  // データに無いポケモン(データを減らしたあとの古い個体など)でも、壊さずに表示する
  if (!species) {
    return (
      <div className="summary">
        <div className="summary-head">
          <span className="summary-name">{individual.nickname || speciesName}</span>
        </div>
        <p className="summary-sub summary-missing">このポケモンのデータがありません({individual.speciesId})。</p>
      </div>
    );
  }

  const battler = buildBattler(individual, null, data);
  const statsText = STAT_KEYS.map((key) => battler.stats[key]).join(compact ? '-' : ' - ');

  // 短い表示: 名前の下に「タイプ」と「実数値」を1行ずつ出す(チームの画面の行で使う)
  if (compact) {
    const typeNames = species.types.map((id) => data.types.get(id)?.name ?? id).join('・');
    return (
      <div className="summary summary-compact">
        <span className="summary-name with-icon">
          <PokeIcon formId={species.id} />
          {individual.nickname || speciesName}
        </span>
        <span className="summary-sub summary-line">
          {individual.nickname ? `${speciesName} / ` : ''}
          {typeNames}
        </span>
        {/* 狭い画面で折り返すときは、HABとCDSの間だけで分ける(数字の途中で切らない) */}
        <span className="summary-sub summary-line summary-numbers" aria-label="実数値">
          <span className="nowrap">{STAT_KEYS.slice(0, 3).map((key) => battler.stats[key]).join('-')}-</span>
          <wbr />
          <span className="nowrap">{STAT_KEYS.slice(3).map((key) => battler.stats[key]).join('-')}</span>
        </span>
      </div>
    );
  }

  const moveNames = individual.moveIds.filter((id) => id !== null).map((id) => data.moves.get(id)?.name ?? id);
  const itemName = individual.itemId ? (data.items.get(individual.itemId)?.name ?? individual.itemId) : 'なし';

  return (
    <div className="summary">
      <div className="summary-head">
        <span className="summary-name with-icon">
          <PokeIcon formId={species.id} />
          {individual.nickname || speciesName}
        </span>
        {individual.nickname && <span className="summary-sub">{speciesName}</span>}
        <TypeChips typeIds={species.types} data={data} />
        {trailing}
      </div>
      <p className="summary-sub">
        {data.natures.get(individual.natureId)?.name} / {data.abilities.get(individual.abilityId)?.name} / {itemName}
      </p>
      <p className="summary-stats" aria-label="実数値">
        {statsText}
      </p>
      <p className="summary-sub">{moveNames.length > 0 ? moveNames.join(' / ') : '技なし'}</p>
    </div>
  );
}
