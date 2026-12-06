// 横に並んだ選択肢から1つを選ぶ部品(「シングル|ダブル」「0.9|1.0|1.1」など)。
// 選んだものだけが、灰色の台の中で白く浮く。

import type { ReactNode } from 'react';

interface Props<T extends string> {
  /** 何を選ぶ欄か(読み上げソフト用の名前) */
  label: string;
  value: T;
  /** icon を付けると、アイコンの下に名前を出す(天気・フィールド) */
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
}

export default function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={option.icon ? 'segmented-option has-icon' : 'segmented-option'}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
