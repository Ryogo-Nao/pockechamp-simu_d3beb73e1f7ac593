// ダメージ計算の画面。
//
// この画面は「入力を集めて、calcDamage を呼び、結果を表示する」だけ。
// 計算の決まりは src/calc/damage/ にあり、ここには書かない。

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpDown, CloudFog, CloudRain, CloudSun, Leaf, Minus, Radio, Snowflake, Sun, Tornado, Zap } from 'lucide-react';
import {
  makeCombatant,
  type Combatant,
  type DamageConditions,
  type TerrainId,
  type WeatherId,
} from '../../calc/damage/context.ts';
import { calcKoMultiHit, formatKo } from '../../calc/damage/ko.ts';
import { calcHazardDamage } from '../../calc/hazards.ts';
import { calcDamage, type DamageResult } from '../../calc/damage/pipeline.ts';
import { UNSUPPORTED_ABILITY_IDS } from '../../calc/damage/rules/index.ts';
import Segmented from '../../components/Segmented.tsx';
import { Group, RowSelect, RowSwitch } from '../../components/Rows.tsx';
import Stepper from '../../components/Stepper.tsx';
import type { MasterData, MoveData, RegulationData } from '../../data/index.ts';
import { requireSpecies } from '../../domain/editIndividual.ts';
import type { Individual } from '../../domain/individual.ts';
import { usableGimmickIds } from '../../gimmicks/registry.ts';
import { listIndividuals } from '../../storage/individuals.ts';
import { moveDetailLabel, powerLabel } from '../individuals/labels.ts';
import PokeIcon from '../../components/PokeIcon.tsx';
import CombatantPanel from './CombatantPanel.tsx';
import './damage.css';
import type { DamageState, SideState } from './state.ts';

interface Props {
  data: MasterData;
  regulation: RegulationData;
  /** 画面の一時データ。ほかの画面へ切り替えても消えないよう、App が持っている */
  state: DamageState;
  onChange: (next: DamageState) => void;
}

/** 技が、ダブルバトルで複数の相手に当たる技か */
const hitsSeveralTargets = (move: MoveData) => move.target === 'allAdjacent' || move.target === 'allAdjacentFoes';

/** 連続技で選べる回数。連続技でなければ [1] */
function hitCountOptions(move: MoveData): number[] {
  if (move.multihit === undefined) return [1];
  if (typeof move.multihit === 'number') return [move.multihit];
  const [min, max] = move.multihit;
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

/** 選択肢に出す、短い名前 */
const WEATHER_SHORT: Record<WeatherId, string> = { sun: 'はれ', rain: 'あめ', sand: 'すな', snow: 'ゆき' };
const TERRAIN_SHORT: Record<TerrainId, string> = { electric: 'エレキ', grassy: 'グラス', psychic: 'サイコ', misty: 'ミスト' };

/** 天気・フィールドの切り替えボタンに付けるアイコン(サイコは念の波紋を表す) */
const iconProps = { className: 'icon', size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
const NONE_ICON = <Minus {...iconProps} />;
const WEATHER_ICONS: Record<WeatherId, ReactNode> = {
  sun: <Sun {...iconProps} />,
  rain: <CloudRain {...iconProps} />,
  sand: <Tornado {...iconProps} />,
  snow: <Snowflake {...iconProps} />,
};
const TERRAIN_ICONS: Record<TerrainId, ReactNode> = {
  electric: <Zap {...iconProps} />,
  grassy: <Leaf {...iconProps} />,
  psychic: <Radio {...iconProps} />,
  misty: <CloudFog {...iconProps} />,
};

/** 画面の上の切り替えで飛ぶ先 */
const SECTIONS = [
  { id: 'damage-attacker', label: '攻撃側' },
  { id: 'damage-defender', label: '防御側' },
  { id: 'damage-field', label: '場' },
] as const;

/** いまどの区切りを見ているか。画面の上のほうにある見出しのうち、いちばん下のもの */
function useCurrentSection(): [string, (id: string) => void] {
  const [current, setCurrent] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    const onScroll = () => {
      const line = 160; // 見出しの帯と切り替えの下あたり
      let found: string = SECTIONS[0].id;
      for (const section of SECTIONS) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= line) found = section.id;
      }
      // いちばん下までスクロールしたら、最後の区切りにする
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) found = SECTIONS[SECTIONS.length - 1].id;
      setCurrent(found);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setCurrent(id);
  };
  return [current, jump];
}

const percent = (value: number) => `${(Math.floor(value * 10) / 10).toFixed(1)}%`;

export default function DamagePage({ data, regulation, state, onChange }: Props) {
  const [currentSection, jumpTo] = useCurrentSection();
  // 保存してある個体(呼び出しの候補)。読み込めなくても、この画面で作って計算はできる
  const [savedIndividuals, setSavedIndividuals] = useState<Individual[]>([]);
  useEffect(() => {
    let cancelled = false;
    listIndividuals()
      .then((list) => {
        if (!cancelled) setSavedIndividuals(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const { attacker, defender, conditions } = state;

  /** 一時データから、計算に渡す「戦っているポケモン」を作る */
  const toCombatant = (side: SideState): Combatant => {
    const species = requireSpecies(data, side.individual.speciesId);
    const gimmickId = usableGimmickIds(regulation, species).find((id) => side.individual.gimmicks[id] !== undefined);
    const combatant = makeCombatant(side.individual, side.gimmickOn && gimmickId ? gimmickId : null, data, {
      ranks: side.ranks,
      status: side.status,
    });
    // タイプを手で変えているときは、そのタイプで計算する(受けるときの相性も、タイプ一致も)
    const form = side.typeOverride
      ? { ...combatant.battler.form, types: side.typeOverride, stabTypes: side.typeOverride }
      : combatant.battler.form;
    return {
      ...combatant,
      battler: { ...combatant.battler, form },
      currentHp: Math.max(1, Math.floor((combatant.battler.stats.hp * side.hpPercent) / 100)),
    };
  };
  const attackerCombatant = toCombatant(attacker);
  const defenderBeforeHazards = toCombatant(defender);

  // 場に出たときのダメージ(ステルスロック、まきびし)。受けたあとのHPで、ダメージと確定数を計算する
  const hazardDamage = calcHazardDamage(
    {
      maxHp: defenderBeforeHazards.battler.stats.hp,
      types: defenderBeforeHazards.battler.form.types,
      abilityId: defenderBeforeHazards.battler.form.abilityId,
      itemId: defender.individual.itemId,
    },
    state.hazards,
    data.typeEffectiveness,
  );
  const hpAfterHazards = Math.max(0, defenderBeforeHazards.currentHp - hazardDamage.total);
  const faintsOnEntry = hazardDamage.total > 0 && hpAfterHazards === 0;
  const defenderCombatant = { ...defenderBeforeHazards, currentHp: Math.max(1, hpAfterHazards) };

  // もらいび のスイッチを出すか。メガシンカ前の特性が もらいび なら、メガシンカ後も出す
  // (チャンピオンズでは、発動した強化がメガシンカ後も続くため)
  const canFlashFire =
    attacker.individual.abilityId === 'flashfire' || attackerCombatant.battler.form.abilityId === 'flashfire';

  // ----- 技の候補: 個体に覚えさせている技を先に、そのほかの覚える技をあとに並べる -----
  const attackerSpecies = requireSpecies(data, attacker.individual.speciesId);
  const toMoves = (ids: readonly (string | null)[]) =>
    ids.map((id) => (id ? data.moves.get(id) : undefined)).filter((move) => move !== undefined);
  const ownMoves = toMoves(attacker.individual.moveIds);
  const otherMoves = toMoves(attackerSpecies.learnset.filter((id) => !attacker.individual.moveIds.includes(id))).sort((a, b) =>
    a.name.localeCompare(b.name, 'ja'),
  );
  // 選んでいた技を、いまのポケモンが覚えないなら、1つ目の技に切り替える
  const move =
    (state.moveId && attackerSpecies.learnset.includes(state.moveId) ? data.moves.get(state.moveId) : undefined) ??
    ownMoves.find((candidate) => candidate.category !== 'status') ??
    ownMoves[0] ??
    // 技を覚えさせていない個体では、タイプが一致する技のうち、威力がいちばん高いものを最初に出しておく
    [...otherMoves]
      .filter((candidate) => candidate.category !== 'status' && candidate.power > 0)
      .sort((a, b) => Number(attackerSpecies.types.includes(b.type)) - Number(attackerSpecies.types.includes(a.type)) || b.power - a.power)[0];

  // ----- 計算 -----
  const canSpread = move !== undefined && conditions.isDoubles && hitsSeveralTargets(move);
  const hitOptions = move ? hitCountOptions(move) : [1];
  const hitCount = hitOptions.includes(state.multiHitCount) ? state.multiHitCount : hitOptions[0];

  let results: DamageResult[] = [];
  let errorMessage: string | null = null;
  if (move) {
    try {
      // 連続技は、1回ずつ計算する(回数で威力が変わる技や、1回目だけ効く補正があるため)
      results = Array.from({ length: hitCount }, (_, index) =>
        calcDamage({
          attacker: attackerCombatant,
          defender: defenderCombatant,
          move,
          conditions: {
            ...conditions,
            isSpread: canSpread && state.spreadEnabled,
            hit: index + 1,
            // スイッチが出ていない(もらいび を持たない)ときは、入れたままでも効かせない
            flashFire: conditions.flashFire && canFlashFire,
          },
          data,
        }),
      );
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : '計算できませんでした';
    }
  }
  const first = results[0];
  const totalMin = results.reduce((sum, result) => sum + result.min, 0);
  const totalMax = results.reduce((sum, result) => sum + result.max, 0);
  const maxHp = defenderCombatant.battler.stats.hp;
  const ko = first && !first.stop ? calcKoMultiHit(results.map((result) => result.rolls), defenderCombatant.currentHp) : null;

  // ----- 注意書き -----
  const notes = [...(first?.notes ?? [])];
  for (const [label, combatant] of [['攻撃側', attackerCombatant], ['防御側', defenderCombatant]] as const) {
    const abilityId = combatant.battler.form.abilityId;
    if (UNSUPPORTED_ABILITY_IDS.has(abilityId)) {
      notes.push(`${label}の特性「${data.abilities.get(abilityId)?.name ?? abilityId}」の補正は、計算に入っていません`);
    }
  }

  const setConditions = (patch: Partial<DamageConditions>) => onChange({ ...state, conditions: { ...conditions, ...patch } });
  const toggle = (label: string, checked: boolean, onToggle: (value: boolean) => void) => (
    <RowSwitch label={label} checked={checked} onChange={onToggle} />
  );

  // いまの技で、計算に使う能力。攻撃側は こうげき か とくこう(ボディプレス は ぼうぎょ)、防御側は ぼうぎょ か とくぼう
  const usedMove = first?.detail.move ?? move;
  const attackKey = (usedMove?.overrideOffensiveStat as 'def' | undefined) ?? (usedMove?.category === 'special' ? 'spa' : 'atk');
  const defenseKey = usedMove?.overrideDefensiveStat === 'def' || usedMove?.category !== 'special' ? 'def' : 'spd';

  return (
    <div className="page damage-page">
      {/* 縦に長いので、上に「区切りへ飛ぶ」切り替えを置く */}
      <nav className="damage-tabs" aria-label="区切りへ移動">
        <div className="segmented">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className="segmented-option"
              aria-current={currentSection === section.id ? 'location' : undefined}
              onClick={() => jumpTo(section.id)}
            >
              {section.label}
            </button>
          ))}
        </div>
      </nav>

      <CombatantPanel
        role="attacker"
        id="damage-attacker"
        data={data}
        regulation={regulation}
        side={attacker}
        battler={attackerCombatant.battler}
        savedIndividuals={savedIndividuals}
        statKey={attackKey}
        onChange={(next) => onChange({ ...state, attacker: next })}
        afterPokemon={
          <Group title="技" note={usedMove?.overrideOffensivePokemon === 'target' ? 'この技は、相手の こうげき で計算します。' : undefined}>
            <RowSelect
              label={<span className="move-name">{move?.name ?? '選んでください'}</span>}
              ariaLabel="技"
              display={
                move ? (
                  <span className="move-detail">
                    {moveDetailLabel(usedMove ?? move, data, first && first.detail.power > 0 ? String(first.detail.power) : powerLabel(move))}
                  </span>
                ) : (
                  ''
                )
              }
              value={move?.id ?? ''}
              groups={[
                { label: 'この個体の技', options: ownMoves.map((candidate) => ({ value: candidate.id, label: candidate.name })) },
                { label: ownMoves.length > 0 ? 'そのほかの覚える技' : '覚える技', options: otherMoves.map((candidate) => ({ value: candidate.id, label: candidate.name })) },
              ].filter((group) => group.options.length > 0)}
              onChange={(value) => onChange({ ...state, moveId: value })}
            />
            {hitOptions.length > 1 && (
              <RowSelect
                label="当たる回数"
                value={String(hitCount)}
                options={hitOptions.map((count) => ({ value: String(count), label: `${count}回` }))}
                onChange={(value) => onChange({ ...state, multiHitCount: Number(value) })}
              />
            )}
          </Group>
        }
      >
        {toggle('急所', conditions.isCritical, (value) => setConditions({ isCritical: value }))}
        {toggle('てだすけ', conditions.helpingHand, (value) => setConditions({ helpingHand: value }))}
        {canFlashFire && toggle('もらいび発動', conditions.flashFire, (value) => setConditions({ flashFire: value }))}
      </CombatantPanel>

      <CombatantPanel
        role="defender"
        id="damage-defender"
        data={data}
        regulation={regulation}
        side={defender}
        battler={defenderCombatant.battler}
        savedIndividuals={savedIndividuals}
        statKey={defenseKey}
        onChange={(next) => onChange({ ...state, defender: next })}
      >
        {toggle('リフレクター', conditions.reflect, (value) => setConditions({ reflect: value }))}
        {toggle('ひかりのかべ', conditions.lightScreen, (value) => setConditions({ lightScreen: value }))}
        {toggle('オーロラベール', conditions.auroraVeil, (value) => setConditions({ auroraVeil: value }))}
        {toggle('ステルスロック', state.hazards.stealthRock, (value) => onChange({ ...state, hazards: { ...state.hazards, stealthRock: value } }))}
        <div className="row">
          <span className="row-label row-main">まきびし</span>
          <Stepper
            label="まきびしをまいた回数"
            value={state.hazards.spikes}
            min={0}
            max={3}
            format={(count) => `${count}回`}
            onChange={(value) => onChange({ ...state, hazards: { ...state.hazards, spikes: value } })}
          />
        </div>
        {(state.hazards.stealthRock || state.hazards.spikes > 0) && (
          <div className="box-section hazard-result" aria-live="polite">
            <p>
              登場時のダメージ <strong>{hazardDamage.total}</strong>({percent((hazardDamage.total / maxHp) * 100)})
            </p>
            <p className="row-sub">
              {state.hazards.stealthRock && `ステルスロック ${hazardDamage.stealthRock}`}
              {state.hazards.stealthRock && state.hazards.spikes > 0 && ' + '}
              {state.hazards.spikes > 0 && `まきびし ${hazardDamage.spikes}${hazardDamage.spikes === 0 ? '(浮いているので受けない)' : ''}`}
              {' → '}残りHP {hpAfterHazards} / {maxHp}
            </p>
          </div>
        )}
      </CombatantPanel>

      <div className="side" data-role="field">
        <h2 className="side-title" id="damage-field">
          <span className="side-badge" aria-hidden="true">
            <CloudSun className="icon" size={18} strokeWidth={2.25} />
          </span>
          場
        </h2>
        <Group>
          <div className="row row-stack">
            <span className="row-stack-label">対戦形式</span>
            <Segmented
              label="対戦形式"
              value={conditions.isDoubles ? 'doubles' : 'singles'}
              options={[
                { value: 'singles', label: 'シングル' },
                { value: 'doubles', label: 'ダブル' },
              ]}
              onChange={(value) => setConditions({ isDoubles: value === 'doubles' })}
            />
          </div>
          <div className="row row-stack">
            <span className="row-stack-label">天気</span>
            <Segmented
              label="天気"
              value={conditions.weather ?? 'none'}
              options={[
                { value: 'none', label: 'なし', icon: NONE_ICON },
                ...(Object.keys(WEATHER_SHORT) as WeatherId[]).map((id) => ({ value: id, label: WEATHER_SHORT[id], icon: WEATHER_ICONS[id] })),
              ]}
              onChange={(value) => setConditions({ weather: value === 'none' ? null : (value as WeatherId) })}
            />
          </div>
          <div className="row row-stack">
            <span className="row-stack-label">フィールド</span>
            <Segmented
              label="フィールド"
              value={conditions.terrain ?? 'none'}
              options={[
                { value: 'none', label: 'なし', icon: NONE_ICON },
                ...(Object.keys(TERRAIN_SHORT) as TerrainId[]).map((id) => ({ value: id, label: TERRAIN_SHORT[id], icon: TERRAIN_ICONS[id] })),
              ]}
              onChange={(value) => setConditions({ terrain: value === 'none' ? null : (value as TerrainId) })}
            />
          </div>
          {canSpread && toggle('範囲技として当てる(0.75倍)', state.spreadEnabled, (value) => onChange({ ...state, spreadEnabled: value }))}
        </Group>
        <button
          type="button"
          className="button-secondary button-block swap-button"
          onClick={() => onChange({ ...state, attacker: defender, defender: attacker, moveId: null })}
        >
          <ArrowUpDown className="icon" size={18} aria-hidden="true" />
          攻守を入れ替える
        </button>
      </div>

      {/* 結果。スマホでは画面の下に固定して、入力を変えながら常に見えるようにする */}
      <section className="result" aria-live="polite" aria-label="計算結果">
        {errorMessage ? (
          <p className="result-stop">{errorMessage}</p>
        ) : !move || !first ? (
          <p className="result-stop">技を選んでください</p>
        ) : faintsOnEntry ? (
          <p className="result-stop">登場時のダメージ({hazardDamage.total})で、ひんしになります</p>
        ) : first.stop ? (
          <p className="result-stop">{first.stop.label}</p>
        ) : (
          <>
            <div className="result-main">
              <span className="result-damage">
                {totalMin}〜{totalMax}
              </span>
              <span className="result-percent">
                {percent((totalMin / maxHp) * 100)}〜{percent((totalMax / maxHp) * 100)}
              </span>
              <span className="result-ko">
                {formatKo(ko)}
                {hazardDamage.total > 0 ? '(登場時ダメージ込み)' : ''}
              </span>
            </div>
            <details className="result-details">
              <summary>
                <span className="result-matchup">
                  <PokeIcon formId={attackerCombatant.battler.form.id} />
                  {move.name}
                  {hitCount > 1 ? `(${hitCount}回)` : ''} →
                  <PokeIcon formId={defenderCombatant.battler.form.id} />
                  {defenderCombatant.battler.form.name} の内訳
                </span>
              </summary>
              <div className="result-body">
                {first.effectiveness !== 1 && <p>タイプ相性: × {first.effectiveness}</p>}
                {results.map((result, index) => (
                  <div key={index} className="result-hit">
                    {hitCount > 1 && <p className="result-hit-title">{index + 1}回目</p>}
                    <p>
                      威力 {result.detail.power} / 攻撃 {result.detail.attack} / 防御 {result.detail.defense}
                    </p>
                    <p className="result-rolls">{result.rolls.join(', ')}</p>
                    {result.detail.modifiers.length > 0 && <p>補正: {result.detail.modifiers.map((modifier) => modifier.label).join('、')}</p>}
                  </div>
                ))}
                <p>
                  相手のHP: {defenderCombatant.currentHp} / {maxHp}
                  {hazardDamage.total > 0 ? `(登場時のダメージ ${hazardDamage.total} を受けたあと)` : ''}
                  。割合は最大HPに対する値、確定数はこのHPで計算
                </p>
              </div>
            </details>
          </>
        )}
        {notes.length > 0 && (
          <ul className="result-notes">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
