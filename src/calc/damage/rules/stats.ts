// 「攻撃」と「防御」の能力値に掛かる補正。
// 手本: @smogon/calc 0.12.0 の calculateAtModsChampions / calculateDefenseChampions / calculateDfModsChampions。

import { WEATHER_LABELS } from '../context.ts';
import type { Situation } from '../situation.ts';
import { isOneOf, mod, type ModifierRule } from './types.ts';

const abilityName = (s: Situation, id: string) => s.data.abilities.get(id)?.name ?? id;

/** はりきり: 物理技の こうげき が 1.5 倍(ほかの補正より先に掛かる) */
const hustleRule: ModifierRule = (s) =>
  s.attackerAbility === 'hustle' && s.move.category === 'physical' ? [mod('attackStat', 6144, abilityName(s, 'hustle'))] : [];

/** 攻撃側の特性 */
const attackAbilityRule: ModifierRule = (s) => {
  const { move, attacker } = s;
  const a = s.attackerAbility;
  const special = move.category === 'special';
  const physical = move.category === 'physical';
  const inPinch = attacker.currentHp <= attacker.battler.stats.hp / 3; // HP が 1/3 以下

  if (a === 'solarpower' && s.weather === 'sun' && special) return [mod('attack', 6144, abilityName(s, a))];
  if (
    (a === 'guts' && attacker.status !== null && physical) ||
    (inPinch &&
      ((a === 'overgrow' && move.type === 'grass') ||
        (a === 'blaze' && move.type === 'fire') ||
        (a === 'torrent' && move.type === 'water') ||
        (a === 'swarm' && move.type === 'bug')))
  ) {
    return [mod('attack', 6144, abilityName(s, a))];
  }
  if (
    (a === 'firemane' && move.type === 'fire') ||
    (a === 'dragonsmaw' && move.type === 'dragon') // りゅうのあぎと: ドラゴン技が 1.5 倍
  ) {
    return [mod('attack', 6144, abilityName(s, a))];
  }
  if (a === 'transistor' && move.type === 'electric') return [mod('attack', 5325, abilityName(s, a))]; // トランジスタ: 第9世代では 1.3 倍
  if ((a === 'waterbubble' && move.type === 'water') || (isOneOf(a, 'hugepower', 'purepower') && physical)) {
    return [mod('attack', 8192, abilityName(s, a))];
  }
  return [];
};

/**
 * もらいび(発動中): ほのお技の こうげき・とくこう が 1.5 倍。
 * 特性そのものではなく「発動した状態」の効果なので、いまの特性を見ない
 * (チャンピオンズでは、発動したあとメガシンカして特性が変わっても続く。
 *  Pokémon Showdown の data/mods/champions/abilities.ts の flashfire)
 */
const flashFireRule: ModifierRule = (s) =>
  s.conditions.flashFire && s.move.type === 'fire'
    ? [mod('attack', 6144, `${s.data.abilities.get('flashfire')?.name ?? 'もらいび'}(発動中)`)]
    : [];

/** 防御側の特性で、相手の攻撃を下げるもの */
const defenderAbilityOnAttackRule: ModifierRule = (s) => {
  const { move } = s;
  const d = s.defenderAbility;
  const result = [];
  if (
    (d === 'thickfat' && isOneOf(move.type, 'fire', 'ice')) ||
    (d === 'waterbubble' && move.type === 'fire') ||
    (d === 'purifyingsalt' && move.type === 'ghost')
  ) {
    result.push(mod('attack', 2048, `相手の${abilityName(s, d)}`));
  }
  if (d === 'heatproof' && move.type === 'fire') result.push(mod('attack', 2048, `相手の${abilityName(s, d)}`));
  return result;
};

/** 攻撃側の持ち物 */
const attackItemRule: ModifierRule = (s) => {
  const item = s.attackerItem;
  const name = (id: string) => s.data.items.get(id)?.name ?? id;
  // でんきだま: ピカチュウが持つと こうげき・とくこう が2倍
  if (item === 'lightball' && s.attacker.individual.speciesId.startsWith('pikachu')) return [mod('attack', 8192, name(item))];
  // こだわりハチマキ: 物理技の こうげき が 1.5 倍。こだわりメガネ: 特殊技の とくこう が 1.5 倍
  if ((item === 'choiceband' && s.move.category === 'physical') || (item === 'choicespecs' && s.move.category === 'special')) {
    return [mod('attack', 6144, name(item))];
  }
  return [];
};

/** 天気による防御の上昇: すなあらし で いわタイプの とくぼう、ゆき で こおりタイプの ぼうぎょ が 1.5 倍 */
const weatherDefenseRule: ModifierRule = (s) => {
  if (s.attackerAbility === 'megasol') return [];
  const types = s.defender.battler.form.types;
  if (s.weather === 'sand' && types.includes('rock') && !s.hitsPhysical) {
    return [mod('defenseStat', 6144, `${WEATHER_LABELS.sand}(いわタイプの とくぼう)`)];
  }
  if (s.weather === 'snow' && types.includes('ice') && s.hitsPhysical) {
    return [mod('defenseStat', 6144, `${WEATHER_LABELS.snow}(こおりタイプの ぼうぎょ)`)];
  }
  return [];
};

/** 防御側の特性 */
/** 防御側の持ち物。とつげきチョッキ: 特殊技を受けるときの とくぼう が 1.5 倍 */
const defenseItemRule: ModifierRule = (s) =>
  s.defenderItem === 'assaultvest' && !s.hitsPhysical
    ? [mod('defense', 6144, `相手の${s.data.items.get('assaultvest')?.name ?? 'とつげきチョッキ'}`)]
    : [];

const defenseAbilityRule: ModifierRule = (s) => {
  const d = s.defenderAbility;
  if (d === 'marvelscale' && s.defender.status !== null && s.hitsPhysical) return [mod('defense', 6144, abilityName(s, d))];
  if (d === 'grasspelt' && s.conditions.terrain === 'grassy' && s.hitsPhysical) return [mod('defense', 6144, abilityName(s, d))];
  if (d === 'furcoat' && s.hitsPhysical) return [mod('defense', 8192, abilityName(s, d))];
  return [];
};

export const STAT_RULES: readonly ModifierRule[] = [
  hustleRule,
  attackAbilityRule,
  flashFireRule,
  defenderAbilityOnAttackRule,
  attackItemRule,
  weatherDefenseRule,
  defenseItemRule,
  defenseAbilityRule,
];
