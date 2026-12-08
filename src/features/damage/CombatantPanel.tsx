// 攻撃側または防御側の1体ぶんの入力欄。
//
// 何も呼び出さなくても、データにあるポケモンを選んでそのまま計算できる。
// 「保存した個体から呼ぶ」で、自分で作った個体を呼び出すこともできる。
// どちらの場合も、ここでの変更は一時的なもので、保存データには影響しない。
//
// 役割(role)によって、出す欄が変わる。
//   攻撃側 … 技(afterPokemon で受け取る)、攻撃に使う能力、威力が変わる条件(children で受け取る)
//   防御側 … HP、受けるのに使う能力、ダメージが変わる条件(children で受け取る)

import { useId, useState, type ReactNode } from 'react';
import { Shield, Swords } from 'lucide-react';
import { STATUS_LABELS, type Ranks, type StatusId } from '../../calc/damage/context.ts';
import type { Battler } from '../../calc/battler.ts';
import { maxStatPointsFor, remainingStatPoints, setStatPoint } from '../../calc/statPoints.ts';
import { natureEffectOn, type NatureEffect } from '../../calc/stats.ts';
import PokemonPicker from '../../components/PokemonPicker.tsx';
import { Chevron, Group, RowSelect, RowSwitch } from '../../components/Rows.tsx';
import Segmented from '../../components/Segmented.tsx';
import Stepper from '../../components/Stepper.tsx';
import TypeChips from '../../components/TypeChips.tsx';
import type { MasterData, RegulationData } from '../../data/index.ts';
import { changeAbility, changeItem, changeNature, changeSpecies, requireSpecies, selectableItems } from '../../domain/editIndividual.ts';
import type { Individual } from '../../domain/individual.ts';
import { natureForEffect } from '../../domain/nature.ts';
import { STAT_KEYS, STAT_LABELS, type StatKey } from '../../domain/stats.ts';
import { gimmickRegistry, usableGimmickIds } from '../../gimmicks/registry.ts';
import { gimmickEditors } from '../gimmick-ui/gimmickEditors.ts';
import { itemGroups } from '../individuals/labels.ts';
import StatPointsEditor from '../individuals/StatPointsEditor.tsx';
import { makeSide, type SideState } from './state.ts';

interface Props {
  role: 'attacker' | 'defender';
  /** 見出しの id(画面の上の切り替えから飛ぶ先) */
  id: string;
  data: MasterData;
  regulation: RegulationData;
  side: SideState;
  /** この1体の「戦闘中の姿」(実数値の表示に使う) */
  battler: Battler;
  /** 保存してある個体(呼び出しの候補) */
  savedIndividuals: Individual[];
  /** いまの技で、計算に使う能力(攻撃側なら こうげき か とくこう、防御側なら ぼうぎょ か とくぼう) */
  statKey: Exclude<StatKey, 'hp'>;
  onChange: (next: SideState) => void;
  /** ポケモンの欄のすぐ下に出すもの(攻撃側の「技」) */
  afterPokemon?: ReactNode;
  /** 条件の行(攻撃側は威力が変わる条件、防御側はダメージが変わる条件) */
  children?: ReactNode;
}

const NATURE_OPTIONS = [
  { value: 'down', label: '0.9' },
  { value: 'neutral', label: '1.0' },
  { value: 'up', label: '1.1' },
] as const;

const formatRank = (rank: number) => (rank > 0 ? `+${rank}` : rank === 0 ? '±0' : String(rank));
const NONE = '__none__';

export default function CombatantPanel({ role, id, data, regulation, side, battler, savedIndividuals, statKey, onChange, afterPokemon, children }: Props) {
  const hpId = useId();
  const { individual } = side;
  const species = requireSpecies(data, individual.speciesId);
  const nature = data.natures.get(individual.natureId) ?? { id: '', name: '', nameEn: '', up: null, down: null };
  const gimmickIds = usableGimmickIds(regulation, species);
  const hasGimmick = (target: Individual) =>
    usableGimmickIds(regulation, requireSpecies(data, target.speciesId)).some((gimmickId) => target.gimmicks[gimmickId] !== undefined);
  const activeGimmickId = gimmickIds.find((gimmickId) => individual.gimmicks[gimmickId] !== undefined);
  const title = role === 'attacker' ? '攻撃側' : '防御側';
  const [isEditingAll, setIsEditingAll] = useState(false);

  /** 個体(写し)を差し替える */
  const setIndividual = (next: Individual) => {
    // ギミックの設定が新しく入ったら、その姿で計算する。設定が無くなったら、発動も解除する
    const gimmickOn = hasGimmick(next) ? side.gimmickOn || !hasGimmick(individual) : false;
    // ポケモンそのものを変えたら、もう「呼び出した個体」ではないので、呼び出し元の表示を外す
    const sourceId = next.speciesId === individual.speciesId ? side.sourceId : null;
    // ポケモンを変えたら、手で変えたタイプは元に戻す
    const typeOverride = next.speciesId === individual.speciesId ? side.typeOverride : null;
    onChange({ ...side, individual: next, sourceId, gimmickOn, typeOverride });
  };

  // ----- タイプの変更 -----
  const [isEditingTypes, setIsEditingTypes] = useState(false);
  const typeOptions = [...data.types.values()].map((type) => ({ value: type.id, label: type.name }));
  const [type1, type2 = ''] = battler.form.types;
  /** タイプを手で指定する。2つ目は「なし」にもできる。同じタイプを2つ選んだら1つにまとめる */
  const setTypes = (first: string, second: string) =>
    onChange({ ...side, typeOverride: second === '' || second === first ? [first] : [first, second] });

  const setPoints = (key: StatKey, value: number) => setIndividual({ ...individual, statPoints: setStatPoint(individual.statPoints, key, value) });
  const setRank = (key: keyof Ranks, value: number) => onChange({ ...side, ranks: { ...side.ranks, [key]: value } });

  const displayName = (saved: Individual) => {
    const name = data.pokemon.get(saved.speciesId)?.name ?? '不明なポケモン';
    return saved.nickname ? `${saved.nickname}(${name})` : name;
  };
  // データにあるポケモンの個体だけを、呼び出しの候補にする
  const loadable = savedIndividuals.filter((saved) => data.pokemon.has(saved.speciesId));
  const maxHp = battler.stats.hp;
  const currentHp = Math.max(1, Math.floor((maxHp * side.hpPercent) / 100));

  /** 能力1つぶんの行: 名前、実数値、能力ポイントの増減 */
  const statRow = (key: StatKey) => (
    <div className="row" key={key}>
      <span className="row-main">
        <span className="row-label">{STAT_LABELS[key]}</span>
        <span className="row-sub">能力ポイント</span>
      </span>
      <output className="row-big-number calc-value">{battler.stats[key]}</output>
      <Stepper
        label={`${title}の${STAT_LABELS[key]}の能力ポイント`}
        value={individual.statPoints[key]}
        min={0}
        max={maxStatPointsFor(individual.statPoints, key)}
        onChange={(value) => setPoints(key, value)}
      />
    </div>
  );

  const Icon = role === 'attacker' ? Swords : Shield;

  return (
    <div className="side" data-role={role}>
      <h2 className="side-title" id={id}>
        <span className="side-badge" aria-hidden="true">
          <Icon className="icon" size={18} strokeWidth={2.25} />
        </span>
        {title}
      </h2>

      <Group note={side.sourceId ? '呼び出した個体をここで変えても、保存した個体は変わりません。' : undefined}>
        <PokemonPicker
          data={data}
          value={individual.speciesId}
          onChange={(speciesId) => setIndividual(changeSpecies(individual, speciesId, data))}
          displayName={battler.form.name}
          iconFormId={battler.form.id}
          sub={
            <>
              {/* タイプの表示をタップすると、タイプを変える欄が開く */}
              <button
                type="button"
                className="type-button row-front"
                aria-expanded={isEditingTypes}
                aria-label={`${title}のタイプを変える`}
                onClick={() => setIsEditingTypes(!isEditingTypes)}
              >
                <TypeChips typeIds={battler.form.types} data={data} />
                <span className="type-button-hint">{side.typeOverride ? '変更中' : '変更'}</span>
              </button>
              <span className="row-sub">種族値 {STAT_KEYS.map((key) => battler.form.baseStats[key]).join('-')}</span>
            </>
          }
        />
        {isEditingTypes && (
          <>
            <RowSelect label="タイプ1" value={type1} options={typeOptions} onChange={(value) => setTypes(value, type2)} />
            <RowSelect
              label="タイプ2"
              value={type2}
              options={[{ value: '', label: 'なし' }, ...typeOptions]}
              onChange={(value) => setTypes(type1, value)}
            />
            <div className="box-section type-editor">
              <p className="row-sub">特性や技でタイプが変わった場面を計算できます。受けるときの相性と、タイプ一致の両方に使います。</p>
              <div className="type-editor-actions">
                <button type="button" className="link-button" disabled={!side.typeOverride} onClick={() => onChange({ ...side, typeOverride: null })}>
                  元のタイプに戻す
                </button>
                <button type="button" className="link-button" onClick={() => setIsEditingTypes(false)}>
                  閉じる
                </button>
              </div>
            </div>
          </>
        )}
        {loadable.length > 0 && (
          <RowSelect
            label="保存した個体から呼ぶ"
            ariaLabel={`${title}に、保存した個体を呼び出す`}
            value={side.sourceId ?? NONE}
            options={[{ value: NONE, label: '選ぶ' }, ...loadable.map((saved) => ({ value: saved.id, label: displayName(saved) }))]}
            onChange={(value) => {
              const saved = loadable.find((candidate) => candidate.id === value);
              if (saved) onChange({ ...makeSide(saved, saved.id), gimmickOn: hasGimmick(saved) });
            }}
          />
        )}
      </Group>

      {afterPokemon}

      {/* 計算に使う能力だけを出す。防御側は HP も使う */}
      <Group title="能力">
        {role === 'defender' && statRow('hp')}
        {statRow(statKey)}
        <div className="row">
          <span className="row-main">
            <span className="row-label">性格補正</span>
            <span className="row-sub">{nature.name}</span>
          </span>
          <Segmented
            label={`${title}の${STAT_LABELS[statKey]}の性格補正`}
            value={natureEffectOn(nature, statKey)}
            options={NATURE_OPTIONS}
            onChange={(effect: NatureEffect) => {
              const next = natureForEffect([...data.natures.values()], nature, statKey, effect);
              if (next) setIndividual(changeNature(individual, next.id, data));
            }}
          />
        </div>
        <div className="row">
          <span className="row-main">
            <span className="row-label">ランク</span>
            <span className="row-sub">{STAT_LABELS[statKey]}</span>
          </span>
          <Stepper
            label={`${title}の${STAT_LABELS[statKey]}のランク補正`}
            value={side.ranks[statKey]}
            min={-6}
            max={6}
            format={formatRank}
            onChange={(value) => setRank(statKey, value)}
          />
        </div>
        <div className="row calc-footer">
          <span className="row-sub">
            能力ポイントの残り <strong className="calc-remaining">{remainingStatPoints(individual.statPoints)}</strong>
          </span>
          <button type="button" className="link-button" aria-expanded={isEditingAll} onClick={() => setIsEditingAll(!isEditingAll)}>
            {isEditingAll ? 'すべての能力を閉じる' : 'すべての能力を編集'}
            <span className={isEditingAll ? 'calc-footer-chevron is-open' : 'calc-footer-chevron'}>
              <Chevron />
            </span>
          </button>
        </div>
      </Group>

      {isEditingAll && (
        <>
          <StatPointsEditor
            title={`${title}のすべての能力ポイント`}
            statPoints={individual.statPoints}
            nature={nature}
            columns={[{ label: '実数値', baseStats: battler.form.baseStats, stats: battler.stats }]}
            onChange={(statPoints) => setIndividual({ ...individual, statPoints })}
          />
          <Group title={`${title}のランク`}>
            {(['atk', 'def', 'spa', 'spd', 'spe'] as const).map((key) => (
              <div className="row" key={key}>
                <span className="row-label row-main">{STAT_LABELS[key]}</span>
                <Stepper
                  label={`${title}の${STAT_LABELS[key]}のランク`}
                  value={side.ranks[key]}
                  min={-6}
                  max={6}
                  format={formatRank}
                  onChange={(value) => setRank(key, value)}
                />
              </div>
            ))}
          </Group>
        </>
      )}

      <Group title="個体の状態">
        {gimmickIds.map((gimmickId) => {
          const GimmickEditor = gimmickEditors[gimmickId];
          return <GimmickEditor key={gimmickId} individual={individual} species={species} data={data} onChange={setIndividual} />;
        })}
        {activeGimmickId && (
          <RowSwitch
            label={`${gimmickRegistry[activeGimmickId].label}した姿で計算する`}
            checked={side.gimmickOn}
            onChange={(checked) => onChange({ ...side, gimmickOn: checked })}
          />
        )}
        <RowSelect
          label="特性"
          sub={battler.form.abilityId !== individual.abilityId ? `いまの姿では「${data.abilities.get(battler.form.abilityId)?.name ?? battler.form.abilityId}」` : undefined}
          value={individual.abilityId}
          options={species.abilities.map((abilityId) => ({ value: abilityId, label: data.abilities.get(abilityId)?.name ?? abilityId }))}
          onChange={(value) => setIndividual(changeAbility(individual, value, data))}
        />
        <RowSelect
          label="持ち物"
          value={individual.itemId ?? ''}
          options={[{ value: '', label: 'なし' }]}
          groups={itemGroups(selectableItems(species, data))}
          onChange={(value) => setIndividual(changeItem(individual, value === '' ? null : value, data))}
        />
        <RowSelect
          label="状態異常"
          value={side.status ?? ''}
          options={[
            { value: '', label: 'なし' },
            ...(Object.keys(STATUS_LABELS) as StatusId[]).map((statusId) => ({ value: statusId, label: STATUS_LABELS[statusId] })),
          ]}
          onChange={(value) => onChange({ ...side, status: value === '' ? null : (value as StatusId) })}
        />
        <div className="row">
          <span className="row-main">
            <label className="row-label" htmlFor={hpId}>
              いまのHP
            </label>
            <span className="row-sub">
              {currentHp} / {maxHp}
            </span>
          </span>
          <span className="hp-input">
            <input
              id={hpId}
              className="row-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={side.hpPercent}
              onChange={(event) => {
                const value = Math.trunc(Number(event.target.value));
                onChange({ ...side, hpPercent: Number.isFinite(value) ? Math.max(1, Math.min(100, value)) : 100 });
              }}
            />
            %
          </span>
        </div>
      </Group>

      <Group title={role === 'attacker' ? '威力が変わる条件' : 'ダメージが変わる条件'}>{children}</Group>
    </div>
  );
}
