// 画面を組み立てる小さな部品をまとめたもの。
// 見た目の決まりは styles/global.css の冒頭を参照。
//
//   Group      … 見出し + 白い箱 + 箱の下の説明
//   RowSelect  … 選ぶ行(左に項目名、右に今の値と「›」。押すと選択欄が開く)
//   RowSwitch  … オン/オフのスイッチの行
//   ScreenBar  … 編集画面の上の帯(戻る・画面名・右側の操作)
//   Banner     … 箱の外に出すお知らせ(問題なし・注意)
//   Confirm    … 箱の中に出す削除などの確認
//   SearchBox  … 名前で探す欄

import { useId, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, CircleCheck, Search, TriangleAlert } from 'lucide-react';

/** 選択肢1つ。value は内部で使う値(ID)、label は表示する文字 */
export interface SelectOption {
  value: string;
  label: string;
}

/** 選択肢のグループ(見出しつきのまとまり) */
export interface SelectGroup {
  label: string;
  options: SelectOption[];
}

export function Group({
  title,
  icon,
  action,
  note,
  id,
  children,
}: {
  title?: ReactNode;
  /** 見出しの左に付ける印 */
  icon?: ReactNode;
  /** 見出しの右に置く操作(文字のリンクなど) */
  action?: ReactNode;
  /** 箱の下に出す、小さな説明 */
  note?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section className="group" id={id}>
      {(title || action) && (
        <div className="group-head">
          {title && (
            <h2 className="group-title">
              {icon}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      <div className="box">{children}</div>
      {note && <p className="group-note">{note}</p>}
    </section>
  );
}

export function Chevron() {
  return <ChevronRight className="icon row-chevron" size={18} aria-hidden="true" />;
}

interface RowSelectProps {
  /** 行の左に出す項目名 */
  label: ReactNode;
  /** 読み上げソフト用の名前(label が文字だけなら省略できる) */
  ariaLabel?: string;
  value: string;
  options?: SelectOption[];
  groups?: SelectGroup[];
  onChange: (value: string) => void;
  /** 右に出す値の表示。省略すると、選んでいる選択肢の文字を出す */
  display?: ReactNode;
  /** 項目名の下に出す補足 */
  sub?: ReactNode;
  /** 行の左端に出すもの(技の番号など) */
  leading?: ReactNode;
  disabled?: boolean;
}

/** 選ぶ行。本物の選択欄を透明にして行全体に重ねるので、行のどこを押しても選択欄が開く */
export function RowSelect({ label, ariaLabel, value, options = [], groups = [], onChange, display, sub, leading, disabled }: RowSelectProps) {
  const labelId = useId();
  const selected = [...options, ...groups.flatMap((group) => group.options)].find((option) => option.value === value);
  return (
    <div className="row">
      {leading}
      <div className="row-main">
        <span className="row-label" id={labelId}>
          {label}
        </span>
        {sub && <span className="row-sub">{sub}</span>}
      </div>
      <span className="row-value">
        <span className="row-value-text">{display ?? selected?.label ?? ''}</span>
        <Chevron />
      </span>
      <select
        className="row-select-native"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : labelId}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

/** オン/オフのスイッチの行。行のどこを押しても切り替わる */
export function RowSwitch({
  label,
  sub,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode;
  sub?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="row">
      <span className="row-main">
        <span className="row-label">{label}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

/** 編集画面の上の帯。左に「‹ 戻り先」、中央に画面名、右に状態や主ボタン */
export function ScreenBar({ backLabel, onBack, title, children }: { backLabel: string; onBack: () => void; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="screen-bar">
      <button type="button" className="screen-bar-back" onClick={onBack}>
        <ChevronLeft className="icon" size={24} aria-hidden="true" />
        {backLabel}
      </button>
      <h2 className="screen-bar-title">{title}</h2>
      <div className="screen-bar-end">{children}</div>
    </div>
  );
}

/** 箱の外に出すお知らせ */
export function Banner({ kind, children, role }: { kind: 'ok' | 'warn' | 'danger'; children: ReactNode; role?: 'alert' | 'status' }) {
  const Icon = kind === 'ok' ? CircleCheck : TriangleAlert;
  return (
    <div className={`banner banner-${kind}`} role={role}>
      <Icon className="icon" size={20} aria-hidden="true" />
      <div className="banner-body">{children}</div>
    </div>
  );
}

/** 箱の中に出す確認(削除など)。「やめる」と赤いボタンを並べる */
export function Confirm({
  label,
  children,
  confirmLabel,
  cancelLabel = 'やめる',
  onConfirm,
  onCancel,
}: {
  /** 読み上げソフト用の名前 */
  label: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="confirm" role="alertdialog" aria-label={label}>
      <div className="confirm-text">
        <TriangleAlert className="icon" size={20} aria-hidden="true" />
        <div>{children}</div>
      </div>
      <div className="confirm-actions">
        <button type="button" className="button-secondary" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className="button-danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

/** 名前で探す欄 */
export function SearchBox({ value, onChange, placeholder = '名前で探す', autoFocus }: { value: string; onChange: (value: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <div className="search">
      <Search className="icon" size={20} aria-hidden="true" />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
