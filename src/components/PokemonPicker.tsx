// ポケモンを選ぶ部品。
//
// 画面には「ポケモン」の行を出す。押すと、画面全体に「ポケモンを選ぶ」画面が重なり、
// 名前の一部で絞り込んで選べる(数が多いので、選択欄ではなく検索にしている)。

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { MasterData } from '../data/index.ts';
import { STAT_KEYS } from '../domain/stats.ts';
import { Chevron, ScreenBar, SearchBox } from './Rows.tsx';
import PokeIcon from './PokeIcon.tsx';
import TypeChips from './TypeChips.tsx';

interface Props {
  data: MasterData;
  /** いま選ばれているポケモンの ID */
  value: string;
  onChange: (speciesId: string) => void;
  /** 行の左に出す項目名 */
  label?: string;
  /** 行に出す、名前の下の補足(省略するとタイプと種族値) */
  sub?: ReactNode;
  /** 行の名前の代わりに出す名前(メガシンカ後の姿など) */
  displayName?: string;
  /** 行に出すアイコンの姿の ID(メガシンカ後の姿など)。省略すると、選んでいるポケモンのアイコン */
  iconFormId?: string;
}

/** ひらがなをカタカナにそろえる(「がぶ」でも「ガブ」でも探せるようにするため) */
const toKatakana = (text: string) => text.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));

export default function PokemonPicker({ data, value, onChange, label = 'ポケモン', sub, displayName, iconFormId }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const species = data.pokemon.get(value);
  const baseText = species ? `種族値 ${STAT_KEYS.map((key) => species.baseStats[key]).join('-')}` : '';

  return (
    <>
      <div className="row pokemon-row">
        <button type="button" className="pokemon-row-button" aria-label={`${label}を選ぶ(いまは ${species?.name ?? '未選択'})`} onClick={() => setIsOpen(true)} />
        <span className="pokemon-row-label">{label}</span>
        <div className="row-main">
          <span className="pokemon-row-name">
            <span className="summary-name with-icon">
              {species && <PokeIcon formId={iconFormId ?? species.id} />}
              {displayName ?? species?.name ?? '未選択'}
            </span>
            <Chevron />
          </span>
          {sub ?? (
            <span className="pokemon-row-sub">
              {species && <TypeChips typeIds={species.types} data={data} />}
              <span className="row-sub">{baseText}</span>
            </span>
          )}
        </div>
      </div>
      {isOpen && (
        <PokemonSheet
          data={data}
          value={value}
          title={`${label}を選ぶ`}
          onClose={() => setIsOpen(false)}
          onPick={(id) => {
            setIsOpen(false);
            if (id !== value) onChange(id);
          }}
        />
      )}
    </>
  );
}

function PokemonSheet({ data, value, title, onClose, onPick }: { data: MasterData; value: string; title: string; onClose: () => void; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const all = [...data.pokemon.values()];
  const keyword = toKatakana(query.trim());
  const matches = keyword === '' ? all : all.filter((species) => toKatakana(species.name).includes(keyword));

  // 開いているあいだは、後ろの画面がスクロールしないようにする。Esc キーで閉じる
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // 開いたときは、いま選んでいるポケモンが見えるところまで動かす
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <ScreenBar backLabel="戻る" onBack={onClose} title={title} />
      <div className="sheet-search">
        <SearchBox value={query} onChange={setQuery} placeholder="名前で絞る(ひらがなでも可)" />
      </div>
      <div className="sheet-list" ref={listRef}>
        {matches.length === 0 ? (
          <p className="empty">「{query}」に合うポケモンはいません。</p>
        ) : (
          <div className="box" role="listbox" aria-label={title}>
            {matches.map((species) => (
              <button
                key={species.id}
                type="button"
                role="option"
                aria-selected={species.id === value}
                className="row sheet-option"
                onClick={() => onPick(species.id)}
              >
                <span className="row-main">
                  <span className="row-label with-icon">
                    <PokeIcon formId={species.id} />
                    {species.name}
                  </span>
                  <TypeChips typeIds={species.types} data={data} />
                </span>
                {species.id === value && <Check className="icon sheet-option-check" size={20} aria-hidden="true" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
