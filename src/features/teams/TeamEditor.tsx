// チーム1つの編集画面(名前、メンバーの追加・並べ替え・外す)。
//
// この画面は保存のしかたを知らない。変更後のチームを onChange に渡すだけ。
// メンバーの決まり(最大6体、同じ個体は1回だけ)は domain/team.ts にある。

import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import IndividualSummary from '../../components/IndividualSummary.tsx';
import { Banner, Group, ScreenBar, SearchBox } from '../../components/Rows.tsx';
import type { MasterData } from '../../data/index.ts';
import type { Individual } from '../../domain/individual.ts';
import { MAX_TEAM_MEMBERS } from '../../domain/limits.ts';
import {
  MAX_TEAM_NAME_LENGTH,
  addMember,
  isTeamFull,
  moveMember,
  removeMember,
  renameTeam,
  type Team,
} from '../../domain/team.ts';

interface Props {
  data: MasterData;
  team: Team;
  /** 保存されているすべての個体 */
  individuals: Individual[];
  /** チームが変わったとき、変更後のチームを渡して呼ぶ関数 */
  onChange: (next: Team) => void;
  onBack: () => void;
}

export default function TeamEditor({ data, team, individuals, onChange, onBack }: Props) {
  // 名前は、入力している途中の文字を画面で持ち、入力欄から離れたときに保存する
  // (1文字打つたびに保存しないため)
  const [nameDraft, setNameDraft] = useState(team.name);
  const [query, setQuery] = useState('');
  const nameId = useId();

  const individualById = new Map(individuals.map((individual) => [individual.id, individual]));
  const full = isTeamFull(team);

  const displayName = (individual: Individual) =>
    individual.nickname || (data.pokemon.get(individual.speciesId)?.name ?? '不明なポケモン');

  // 追加できる候補: まだこのチームに入っていない個体。検索の文字があれば、それで絞る
  const keyword = query.trim();
  const candidates = individuals.filter(
    (individual) =>
      !team.memberIds.includes(individual.id) &&
      (keyword === '' ||
        individual.nickname.includes(keyword) ||
        (data.pokemon.get(individual.speciesId)?.name ?? '').includes(keyword)),
  );

  function commitName() {
    const renamed = renameTeam(team, nameDraft);
    setNameDraft(renamed.name);
    if (renamed.name !== team.name) onChange(renamed);
  }

  return (
    <div className="page">
      <ScreenBar backLabel="一覧" onBack={onBack} title={team.name || '(名前なし)'}>
        <span className="screen-bar-status">
          {team.memberIds.length} / {MAX_TEAM_MEMBERS}
        </span>
      </ScreenBar>

      <Group note="変更はすぐに保存されます。">
        <div className="row">
          <label className="row-label" htmlFor={nameId}>
            チーム名
          </label>
          <input
            id={nameId}
            className="row-input"
            type="text"
            maxLength={MAX_TEAM_NAME_LENGTH}
            placeholder="名前なし"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value)}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur(); // Enter で入力を確定する
            }}
          />
        </div>
      </Group>

      <Group
        title={
          <>
            メンバー{' '}
            <span className="count">
              {team.memberIds.length} / {MAX_TEAM_MEMBERS}
            </span>
          </>
        }
      >
        {team.memberIds.length === 0 && <p className="empty">まだメンバーがいません。下の一覧から追加してください。</p>}
        {team.memberIds.map((id, index) => {
          const individual = individualById.get(id);
          const label = individual ? displayName(individual) : '削除された個体';
          return (
            <div key={id} className="row member-row">
              <span className="member-number">{index + 1}</span>
              <div className="row-main">
                {individual ? (
                  <IndividualSummary individual={individual} data={data} compact />
                ) : (
                  <span className="summary-sub summary-missing">この個体は見つかりません。外してください。</span>
                )}
              </div>
              <button
                type="button"
                className="soft-button is-icon"
                aria-label={`${label}を上へ`}
                disabled={index === 0}
                onClick={() => onChange(moveMember(team, index, index - 1))}
              >
                <ArrowUp className="icon" size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="soft-button is-icon"
                aria-label={`${label}を下へ`}
                disabled={index === team.memberIds.length - 1}
                onClick={() => onChange(moveMember(team, index, index + 1))}
              >
                <ArrowDown className="icon" size={20} aria-hidden="true" />
              </button>
              <button type="button" className="danger-icon-button" aria-label={`${label}を外す`} title="外す" onClick={() => onChange(removeMember(team, id))}>
                <X className="icon" size={22} strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </Group>

      <section className="group">
        <div className="group-head">
          <h2 className="group-title">メンバーを追加</h2>
        </div>
        {full && (
          <Banner kind="warn">
            <p>1チームは{MAX_TEAM_MEMBERS}体までです。追加するには、先にメンバーを外してください。</p>
          </Banner>
        )}
        {individuals.length === 0 ? (
          <div className="box">
            <p className="empty">保存した個体がありません。先に「個体」の画面で個体を作って保存してください。</p>
          </div>
        ) : (
          <>
            <SearchBox value={query} onChange={setQuery} />
            <div className="box">
              {candidates.length === 0 && (
                <p className="empty">
                  {keyword === '' ? '追加できる個体はありません(すべてこのチームに入っています)。' : `「${keyword}」に合う個体はありません。`}
                </p>
              )}
              {candidates.map((individual) => (
                <div key={individual.id} className="row">
                  <div className="row-main">
                    <IndividualSummary individual={individual} data={data} compact />
                  </div>
                  <button
                    type="button"
                    className="soft-button"
                    aria-label={`${displayName(individual)}を追加`}
                    disabled={full}
                    onClick={() => onChange(addMember(team, individual.id))}
                  >
                    <Plus className="icon" size={18} strokeWidth={2.5} aria-hidden="true" />
                    追加
                  </button>
                </div>
              ))}
            </div>
            <p className="group-note">保存した個体のうち、このチームに入っていないものが並びます。</p>
          </>
        )}
      </section>
    </div>
  );
}
