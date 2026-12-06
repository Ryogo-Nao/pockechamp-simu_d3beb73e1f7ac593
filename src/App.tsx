// アプリ全体の枠。上の見出し、画面の切り替え(タブ)、いま選んでいる画面を表示する。

import { useEffect, useState } from 'react';
import { Settings, Swords, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import './App.css';
import { masterData } from './data/index.ts';
import DamagePage from './features/damage/DamagePage.tsx';
import { createInitialDamageState } from './features/damage/state.ts';
import IndividualsPage from './features/individuals/IndividualsPage.tsx';
import SettingsPage from './features/settings/SettingsPage.tsx';
import TeamsPage from './features/teams/TeamsPage.tsx';
import { loadRegulationId, saveRegulationId } from './storage/settings.ts';

/** 画面の一覧。id は内部で使う名前、label は表示する名前、icon はタブの印 */
const SCREENS: readonly { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'individuals', label: '個体', icon: UserRound },
  { id: 'teams', label: 'チーム', icon: UsersRound },
  { id: 'damage', label: 'ダメージ計算', icon: Swords },
  { id: 'settings', label: '設定', icon: Settings },
] as const;

type ScreenId = 'individuals' | 'teams' | 'damage' | 'settings';

export default function App() {
  // useState は「画面が覚えておく値」を作る。値を変えると、React が画面を描き直す。
  // ここでは「いまどの画面を表示しているか」を覚えている。
  const [screenId, setScreenId] = useState<ScreenId>('individuals');

  // ダメージ計算の画面の一時データ。ほかの画面へ切り替えても消えないよう、ここで持つ
  // (ページを再読み込みすると消える。保存した個体には影響しない)
  const [damageState, setDamageState] = useState(() => createInitialDamageState(masterData));

  // 選んでいるレギュレーション。設定の画面で切り替える。選んだものは保存しておき、次に開いたときに読み込む
  const [regulationId, setRegulationId] = useState(masterData.regulations[0].id);
  useEffect(() => {
    let cancelled = false;
    loadRegulationId()
      .then((saved) => {
        if (!cancelled && saved && masterData.regulations.some((candidate) => candidate.id === saved)) setRegulationId(saved);
      })
      .catch(() => {}); // 読み込めなくても、1つ目のレギュレーションで使える
    return () => {
      cancelled = true;
    };
  }, []);
  const regulation = masterData.regulations.find((candidate) => candidate.id === regulationId) ?? masterData.regulations[0];
  const changeRegulation = (id: string) => {
    setRegulationId(id);
    saveRegulationId(id).catch(() => {});
  };

  /** 画面を切り替える。切り替えたら、いちばん上から見せる */
  const openScreen = (id: ScreenId) => {
    setScreenId(id);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">対戦補助ツール</h1>
        <span className="app-badge">非公式</span>
      </header>

      <main className="app-main">
        {screenId === 'individuals' ? (
          <IndividualsPage data={masterData} regulation={regulation} />
        ) : screenId === 'teams' ? (
          <TeamsPage data={masterData} />
        ) : screenId === 'damage' ? (
          <DamagePage data={masterData} regulation={regulation} state={damageState} onChange={setDamageState} />
        ) : (
          <SettingsPage data={masterData} regulation={regulation} onRegulationChange={changeRegulation} />
        )}
      </main>

      <nav className="app-nav" aria-label="画面の切り替え">
        {SCREENS.map(({ id, label, icon: Icon }) => {
          const isCurrent = id === screenId;
          return (
            <button
              key={id}
              type="button"
              className="app-nav-button"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => openScreen(id as ScreenId)}
            >
              <span className="app-nav-icon">
                <Icon className="icon" size={22} strokeWidth={isCurrent ? 2.25 : 1.75} aria-hidden="true" />
              </span>
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
