// 設定の画面: レギュレーションの切り替え、全データの書き出し、データの読み込み(別の画面)、データの出典(別の画面)。

import { useId, useRef, useState, type ReactNode } from 'react';
import { BookOpen, ClipboardCopy, Database, Download, FileUp, Upload, type LucideIcon } from 'lucide-react';
import { Banner, Chevron, Group, RowSelect, ScreenBar } from '../../components/Rows.tsx';
import Segmented from '../../components/Segmented.tsx';
import type { MasterData, RegulationData } from '../../data/index.ts';
import sourcesJson from '../../data/sources.json';
import { MAX_INDIVIDUALS, MAX_TEAMS } from '../../domain/limits.ts';
import { gimmickRegistry } from '../../gimmicks/registry.ts';
import { exportAll, importAll, parseImport, type DataSet, type ImportMode } from '../../storage/exportImport.ts';
import './settings.css';

interface Props {
  data: MasterData;
  regulation: RegulationData;
  onRegulationChange: (id: string) => void;
}

type Message = { kind: 'ok' | 'error'; text: string } | null;

const describe = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** 行の頭に置く、色の付いた四角いアイコン */
function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: 'brand' | 'data' | 'import' | 'about' }) {
  return (
    <span className="tile" data-tone={tone} aria-hidden="true">
      <Icon className="icon" size={18} />
    </span>
  );
}

function MessageBanner({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <Banner kind={message.kind === 'ok' ? 'ok' : 'danger'} role="status">
      <p>{message.text}</p>
    </Banner>
  );
}

export default function SettingsPage({ data, regulation, onRegulationChange }: Props) {
  // いま開いている画面。設定の中で、読み込みと出典は別の画面にする
  const [view, setView] = useState<'main' | 'import' | 'sources'>('main');
  const open = (next: typeof view) => {
    setView(next);
    window.scrollTo(0, 0);
  };

  if (view === 'import') return <ImportView onBack={() => open('main')} />;
  if (view === 'sources') return <SourcesView onBack={() => open('main')} />;
  return (
    <MainView
      data={data}
      regulation={regulation}
      onRegulationChange={onRegulationChange}
      onOpenImport={() => open('import')}
      onOpenSources={() => open('sources')}
    />
  );
}

function MainView({
  data,
  regulation,
  onRegulationChange,
  onOpenImport,
  onOpenSources,
}: Props & { onOpenImport: () => void; onOpenSources: () => void }) {
  const [exportText, setExportText] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<Message>(null);
  const exportAreaRef = useRef<HTMLTextAreaElement>(null);
  const exportAreaId = useId();

  /** 書き出す文字を用意し、ファイルとして保存する */
  async function exportToFile() {
    try {
      const text = await exportAll();
      setExportText(text);
      // 文字をファイルの形(Blob)にして、ダウンロード用のリンクを一時的に作って押す
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `champions-tool-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setExportMessage({
        kind: 'ok',
        text: '書き出しました。ファイルが保存されない場合は、下の内容をコピーして、メモなどに貼り付けて保管してください。',
      });
    } catch (error) {
      setExportMessage({ kind: 'error', text: describe(error, '書き出せませんでした') });
    }
  }

  /** 書き出す内容をコピーする。まだ用意していなければ、ここで用意する */
  async function copyExport() {
    let text = exportText;
    try {
      if (text === null) {
        text = await exportAll();
        setExportText(text);
      }
      await navigator.clipboard.writeText(text);
      setExportMessage({ kind: 'ok', text: 'コピーしました。メモなどに貼り付けて保管できます。' });
    } catch (error) {
      if (text === null) {
        setExportMessage({ kind: 'error', text: describe(error, '書き出せませんでした') });
        return;
      }
      // コピーが許可されていない環境では、文字を選んだ状態にして、手でコピーしてもらう
      requestAnimationFrame(() => exportAreaRef.current?.select());
      setExportMessage({ kind: 'ok', text: '下の内容を選びました。コピーの操作をしてください。' });
    }
  }

  const gimmickNames = regulation.gimmicks.map((id) => gimmickRegistry[id].label).join('、') || 'なし';

  return (
    <div className="page">
      <h2 className="page-title">設定</h2>

      <Group
        title="レギュレーション"
        note="個体の編集とダメージ計算には、ここで選んだレギュレーションで使えるギミックだけが出ます。使えないギミックの設定は、個体から消えずに残ります。"
      >
        <RowSelect
          leading={<Tile icon={BookOpen} tone="brand" />}
          label="使うレギュレーション"
          ariaLabel="使うレギュレーション"
          sub={regulation.name}
          display=""
          value={regulation.id}
          options={data.regulations.map((candidate) => ({ value: candidate.id, label: candidate.name }))}
          onChange={onRegulationChange}
        />
        <div className="row">
          <span className="tile-space" aria-hidden="true" />
          <span className="row-label row-label-muted">使えるギミック</span>
          <span className="row-value">{gimmickNames}</span>
        </div>
      </Group>

      <Group title="データ" note="保存した個体とチームを、1つの JSON ファイルにします。データはこの端末の中だけにあるので、機種変更の前や控えにどうぞ。">
        <button type="button" className="row row-action" onClick={exportToFile}>
          <Tile icon={Download} tone="data" />
          ファイルに書き出す
        </button>
        <button type="button" className="row row-action" onClick={copyExport}>
          <Tile icon={ClipboardCopy} tone="data" />
          書き出す内容をコピー
        </button>
        <button type="button" className="row" onClick={onOpenImport}>
          <Tile icon={Upload} tone="import" />
          <span className="row-main">データを読み込む</span>
          <Chevron />
        </button>
      </Group>

      <MessageBanner message={exportMessage} />
      {exportText !== null && (
        <section className="group">
          <div className="group-head">
            <label className="group-title" htmlFor={exportAreaId}>
              書き出した内容
            </label>
          </div>
          <textarea id={exportAreaId} ref={exportAreaRef} className="text-box settings-text" readOnly value={exportText} />
        </section>
      )}

      <Group
        title="このアプリについて"
        note="個人の学習用に作った非公式のファンツールです。株式会社ポケモン・任天堂・クリーチャーズ・ゲームフリークとは関係ありません。"
      >
        <button type="button" className="row" onClick={onOpenSources}>
          <Tile icon={Database} tone="about" />
          <span className="row-main">
            <span className="row-label">データの出典</span>
            <span className="row-sub">{sourcesJson.sources.map((source) => source.name).join('・')}</span>
          </span>
          <Chevron />
        </button>
      </Group>
    </div>
  );
}

function ImportView({ onBack }: { onBack: () => void }) {
  const [importText, setImportText] = useState('');
  const [mode, setMode] = useState<ImportMode>('merge');
  const [preview, setPreview] = useState<DataSet | null>(null);
  const [importMessage, setImportMessage] = useState<Message>(null);
  const importAreaId = useId();
  const fileId = useId();

  /** 読み込む文字が変わったら、中身を調べて「何件入っているか」を出す。まだ保存データは変えない */
  function inspect(text: string) {
    setImportText(text);
    setPreview(null);
    setImportMessage(null);
    if (text.trim() === '') return;
    try {
      setPreview(parseImport(text));
    } catch (error) {
      setImportMessage({ kind: 'error', text: describe(error, '読み込めませんでした') });
    }
  }

  async function runImport() {
    try {
      const result = await importAll(importText, mode);
      setImportMessage({ kind: 'ok', text: `読み込みました。いまのデータ: 個体 ${result.individuals}体、チーム ${result.teams}個` });
      setPreview(null);
      setImportText('');
    } catch (error) {
      setImportMessage({ kind: 'error', text: describe(error, '読み込めませんでした') });
    }
  }

  return (
    <div className="page">
      <ScreenBar backLabel="設定" onBack={onBack} title="データの読み込み" />

      <Group title="1. 読み込むデータ">
        <label className="row row-action" htmlFor={fileId}>
          <FileUp className="icon" size={22} aria-hidden="true" />
          ファイルを選ぶ
          <input
            id={fileId}
            className="visually-hidden"
            type="file"
            accept=".json,application/json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) inspect(await file.text());
              event.target.value = ''; // 同じファイルをもう一度選べるようにする
            }}
          />
        </label>
        <div className="box-section settings-paste">
          <label className="row-sub" htmlFor={importAreaId}>
            または、内容を貼り付ける
          </label>
          <textarea id={importAreaId} className="text-box settings-text" value={importText} onChange={(event) => inspect(event.target.value)} />
        </div>
      </Group>

      {preview && (
        <>
          <Banner kind="ok">
            <p>
              このファイルには、個体 <strong>{preview.individuals.length}</strong>体・チーム <strong>{preview.teams.length}</strong>個が入っています
            </p>
          </Banner>

          <section className="group">
            <div className="group-head">
              <h2 className="group-title">2. 読み込み方</h2>
            </div>
            <Segmented
              label="読み込み方"
              value={mode}
              options={[
                { value: 'merge', label: '追加する' },
                { value: 'replace', label: '置き換える' },
              ]}
              onChange={setMode}
            />
            {mode === 'merge' ? (
              <p className="group-note">いまのデータに加えます。同じ個体・チームは、ファイルの内容で上書きします。</p>
            ) : (
              <p className="group-note settings-danger">いまの個体とチームは、すべて消えます。元に戻せません。</p>
            )}
          </section>

          <div className="settings-run">
            <button type="button" className={`button-block ${mode === 'replace' ? 'button-danger' : 'button-primary'}`} onClick={runImport}>
              {mode === 'replace' ? '置き換える' : '追加する'}
            </button>
            <button type="button" className="button-text" onClick={() => inspect('')}>
              やめる
            </button>
          </div>
        </>
      )}

      <MessageBanner message={importMessage} />
      <p className="group-note">
        上限は、個体 {MAX_INDIVIDUALS}体、チーム {MAX_TEAMS}個です。超える場合は読み込まず、いまのデータは変わりません。
      </p>
    </div>
  );
}

function SourcesView({ onBack }: { onBack: () => void }) {
  const row = (label: string, value: ReactNode) => (
    <div className="row">
      <span className="row-label row-label-muted source-label">{label}</span>
      <span className="row-value source-value">{value}</span>
    </div>
  );
  return (
    <div className="page">
      <ScreenBar backLabel="設定" onBack={onBack} title="データの出典" />
      {sourcesJson.sources.map((source) => (
        <Group key={source.id} title={`${source.name}(${source.license})`}>
          {row('使っているもの', source.usedFor)}
          {row('著作権', source.copyright)}
          {row('取得した版', <span className="source-commit">{source.commit.slice(0, 10)}</span>)}
        </Group>
      ))}
      <Group title="ポケモンのアイコン(Pokémon Showdown)">
        {row('使っているもの', '一覧用アイコン(pokemonicons-sheet.png)')}
        {row('権利', '画像の権利は株式会社ポケモンにあります。利用の許可は得ていません')}
        {row('取得した日', '2026-12-08')}
      </Group>
      <p className="group-note">
        ポケモン {sourcesJson.counts.pokemon}体、技 {sourcesJson.counts.moves}個、特性 {sourcesJson.counts.abilities}個、持ち物{' '}
        {sourcesJson.counts.items}個({sourcesJson.generatedOn} に作成)。有志が管理する非公式のデータです。
      </p>
    </div>
  );
}
