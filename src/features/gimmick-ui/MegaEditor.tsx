// メガシンカの設定欄(選ぶ行1つ)。

import { RowSelect } from '../../components/Rows.tsx';
import { changeMegaForm } from '../../domain/editIndividual.ts';
import type { GimmickEditorProps } from './types.ts';

export default function MegaEditor({ individual, species, data, onChange }: GimmickEditorProps) {
  const options = [
    { value: '', label: 'しない' },
    ...species.megaForms.map((form) => ({ value: form.id, label: form.name })),
  ];
  return (
    <RowSelect
      label="メガシンカ"
      sub="選ぶと持ち物も変わります"
      value={individual.gimmicks.mega?.formId ?? ''}
      options={options}
      onChange={(value) => onChange(changeMegaForm(individual, value === '' ? null : value, data))}
    />
  );
}
