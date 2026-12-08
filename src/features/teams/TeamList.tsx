// チームの一覧。
// 1チームずつ白い箱に入れる。箱の上の部分を押すと編集画面が開き、下の端に並べ替え・複製・削除が並ぶ。

import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { Banner, Chevron, Confirm } from '../../components/Rows.tsx';
import type { MasterData } from '../../data/index.ts';
import type { Individual } from '../../domain/individual.ts';
import { MAX_TEAMS, MAX_TEAM_MEMBERS } from '../../domain/limits.ts';
import type { Team } from '../../domain/team.ts';
import PokeIcon from '../../components/PokeIcon.tsx';

interface Props {
  data: MasterData;
  teams: Team[];
  individuals: Individual[];
  onCreate: () => void;
  onEdit: (team: Team) => void;
  onDuplicate: (team: Team) => void;
  onDelete: (team: Team) => void;
  /** 一覧の中で、fromIndex 番目のチームを toIndex 番目へ動かす */
  onMove: (fromIndex: number, toIndex: number) => void;
}

export default function TeamList({ data, teams, individuals, onCreate, onEdit, onDuplicate, onDelete, onMove }: Props) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const isFull = teams.length >= MAX_TEAMS;

  // 個体の id から名前を引くための表
  // 個体の id から、ポケモンの ID を引くための表(アイコンを出すのに使う)
  const speciesIdById = new Map(individuals.map((individual) => [individual.id, individual.speciesId]));
  const nameById = new Map(
    individuals.map((individual) => [
      individual.id,
      individual.nickname || (data.pokemon.get(individual.speciesId)?.name ?? '不明なポケモン'),
    ]),
  );

  return (
    <div className="page">
      <div className="page-head">
        <h2 className="page-title">チーム</h2>
        <span className="count">
          {teams.length} / {MAX_TEAMS}
        </span>
        <button type="button" className="button-primary" disabled={isFull} onClick={onCreate}>
          <Plus className="icon" size={20} strokeWidth={2.5} aria-hidden="true" />
          新しく作る
        </button>
      </div>

      {isFull && (
        <Banner kind="warn">
          <p>チームは{MAX_TEAMS}個まで保存できます。新しく作るには、使わないチームを削除してください。</p>
        </Banner>
      )}

      {teams.length === 0 && (
        <div className="box">
          <p className="empty">まだチームがありません。「新しく作る」から作成できます。</p>
        </div>
      )}

      <ul className="plain-list card-list">
        {teams.map((team, index) => {
          const memberNames = team.memberIds.map((id) => nameById.get(id) ?? '(削除された個体)');
          // 6枠ぶん並べる。空いている枠は「空き」と出す
          const slots = Array.from({ length: MAX_TEAM_MEMBERS }, (_, slot) => memberNames[slot] ?? null);
          const speciesIdAt = (slot: number) => speciesIdById.get(team.memberIds.at(slot) ?? '');
          const teamLabel = team.name || '(名前なし)';
          return (
            <li key={team.id} className="box">
              <button type="button" className="card-main" aria-label={`${teamLabel}を編集`} onClick={() => onEdit(team)}>
                <span className="summary-head">
                  <span className="summary-name">{teamLabel}</span>
                  <span className="count">
                    {team.memberIds.length} / {MAX_TEAM_MEMBERS}
                  </span>
                  <Chevron />
                </span>
                {team.memberIds.length === 0 ? (
                  <span className="summary-sub">メンバーなし</span>
                ) : (
                  <span className="team-members" aria-label={`メンバー: ${memberNames.join('、')}`}>
                    {slots.map((name, slot) => (
                      <span key={slot} className={name ? 'team-member' : 'team-member is-empty'} aria-hidden="true">
                        {speciesIdAt(slot) && <PokeIcon formId={speciesIdAt(slot)!} />}
                        <span className="team-member-name">{name ?? '空き'}</span>
                      </span>
                    ))}
                  </span>
                )}
              </button>

              {confirmingDeleteId === team.id ? (
                <Confirm
                  label="削除の確認"
                  confirmLabel="削除する"
                  onCancel={() => setConfirmingDeleteId(null)}
                  onConfirm={() => {
                    setConfirmingDeleteId(null);
                    onDelete(team);
                  }}
                >
                  <p>チーム「{teamLabel}」を削除しますか? 元に戻せません。メンバーの個体は消えません。</p>
                </Confirm>
              ) : (
                <div className="action-bar">
                  <button type="button" className="action-icon" aria-label={`${teamLabel}を上へ`} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
                    <ArrowUp className="icon" size={20} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="action-icon"
                    aria-label={`${teamLabel}を下へ`}
                    disabled={index === teams.length - 1}
                    onClick={() => onMove(index, index + 1)}
                  >
                    <ArrowDown className="icon" size={20} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`${teamLabel}を複製`} disabled={isFull} onClick={() => onDuplicate(team)}>
                    <Copy className="icon" size={18} aria-hidden="true" />
                    複製
                  </button>
                  <button type="button" className="action-danger" aria-label={`${teamLabel}を削除`} onClick={() => setConfirmingDeleteId(team.id)}>
                    <Trash2 className="icon" size={18} aria-hidden="true" />
                    削除
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
