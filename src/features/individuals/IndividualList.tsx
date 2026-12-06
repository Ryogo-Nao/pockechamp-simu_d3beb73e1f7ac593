// 保存した個体の一覧。
// 1体ずつ白い箱に入れる。箱の上の部分を押すと編集画面が開き、下の端に「複製」「削除」が並ぶ。

import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import IndividualSummary from '../../components/IndividualSummary.tsx';
import { Banner, Chevron, Confirm, SearchBox } from '../../components/Rows.tsx';
import type { MasterData } from '../../data/index.ts';
import type { Individual } from '../../domain/individual.ts';
import { MAX_INDIVIDUALS } from '../../domain/limits.ts';
import { teamsContaining, type Team } from '../../domain/team.ts';

interface Props {
  data: MasterData;
  individuals: Individual[];
  /** 保存されているチーム(削除の確認で「どのチームに入っているか」を出すために使う) */
  teams: Team[];
  onCreate: () => void;
  onEdit: (individual: Individual) => void;
  onDuplicate: (individual: Individual) => void;
  onDelete: (individual: Individual) => void;
}

export default function IndividualList({ data, individuals, teams, onCreate, onEdit, onDuplicate, onDelete }: Props) {
  const [query, setQuery] = useState('');
  // 削除の確認を出している個体の id。確認していなければ null
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  const isFull = individuals.length >= MAX_INDIVIDUALS;
  const speciesName = (individual: Individual) => data.pokemon.get(individual.speciesId)?.name ?? '不明なポケモン';

  // 検索: ニックネームかポケモンの名前に、入力した文字が含まれるものだけを残す
  const keyword = query.trim();
  const visible = individuals.filter(
    (individual) => keyword === '' || individual.nickname.includes(keyword) || speciesName(individual).includes(keyword),
  );

  return (
    <div className="page">
      <div className="page-head">
        <h2 className="page-title">個体</h2>
        <span className="count">
          {individuals.length} / {MAX_INDIVIDUALS}
        </span>
        <button type="button" className="button-primary" disabled={isFull} onClick={onCreate}>
          <Plus className="icon" size={20} strokeWidth={2.5} aria-hidden="true" />
          新しく作る
        </button>
      </div>

      {isFull && (
        <Banner kind="warn">
          <p>個体は{MAX_INDIVIDUALS}体まで保存できます。新しく作るには、使わない個体を削除してください。</p>
        </Banner>
      )}

      {individuals.length > 0 && <SearchBox value={query} onChange={setQuery} />}

      {individuals.length === 0 && (
        <div className="box">
          <p className="empty">まだ個体がありません。「新しく作る」から作成して保存すると、ここに並びます。</p>
        </div>
      )}
      {individuals.length > 0 && visible.length === 0 && (
        <div className="box">
          <p className="empty">「{keyword}」に合う個体はありません。</p>
        </div>
      )}

      <ul className="plain-list card-list">
        {visible.map((individual) => {
          const species = data.pokemon.get(individual.speciesId);
          const memberOf = teamsContaining(teams, individual.id);
          const teamNames = memberOf.map((team) => team.name || '(名前なし)').join('、');
          const name = individual.nickname || speciesName(individual);
          return (
            <li key={individual.id} className="box">
              <button
                type="button"
                className="card-main"
                aria-label={`${name}を編集`}
                disabled={!species}
                onClick={() => onEdit(individual)}
              >
                <IndividualSummary individual={individual} data={data} trailing={species && <Chevron />} />
                {memberOf.length > 0 && <p className="summary-sub">チーム: {teamNames}</p>}
              </button>

              {confirmingDeleteId === individual.id ? (
                <Confirm
                  label="削除の確認"
                  confirmLabel="削除する"
                  onCancel={() => setConfirmingDeleteId(null)}
                  onConfirm={() => {
                    setConfirmingDeleteId(null);
                    onDelete(individual);
                  }}
                >
                  <p>この個体を削除しますか? 元に戻せません。</p>
                  {memberOf.length > 0 && <p>次のチームからも外れます: {teamNames}</p>}
                </Confirm>
              ) : (
                <div className="action-bar">
                  <button type="button" disabled={isFull} aria-label={`${name}を複製`} onClick={() => onDuplicate(individual)}>
                    <Copy className="icon" size={18} aria-hidden="true" />
                    複製
                  </button>
                  <button type="button" className="action-danger" aria-label={`${name}を削除`} onClick={() => setConfirmingDeleteId(individual.id)}>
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
