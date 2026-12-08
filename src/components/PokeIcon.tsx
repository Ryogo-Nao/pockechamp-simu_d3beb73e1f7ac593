// ポケモンの一覧用アイコンを出す部品。
//
// アイコンは、たくさんの小さな絵を1枚に並べた画像(public/pokemon-icons.png)になっている。
// この部品は「40×30 の窓」を作り、背景に大きな画像を置いて、見せたい絵の位置まで背景をずらす
// (CSS の background-position)。1体ずつ画像を切り分けなくてよく、画像の読み込みも1回で済む。
//
// 位置の表(src/data/pokemon-icons.json)は npm run icons:build が作る。
// 表に無い姿のときは、何も出さない(名前だけが残る)。
//
// 画像: Pokémon Showdown の一覧用アイコン。画像の権利は株式会社ポケモンにある(THIRD_PARTY_NOTICES.md)

import type { CSSProperties } from 'react';
import iconData from '../data/pokemon-icons.json';

// 「ID → [左からの位置, 上からの位置]」の表。表に無い ID は undefined になる
const positions: Record<string, number[] | undefined> = iconData.positions;

// import.meta.env.BASE_URL は、アプリを置いた場所(このアプリでは './')。公開先のどこに置いても画像が見つかる
const SHEET_URL = `${import.meta.env.BASE_URL}pokemon-icons.png`;

interface Props {
  /** 姿の ID(例: "garchomp"、"garchompmega") */
  formId: string;
  /** 拡大の倍率。1 で 40×30 ピクセル */
  scale?: number;
}

export default function PokeIcon({ formId, scale = 1 }: Props) {
  const position = positions[formId];
  if (!position) return null;
  const [left, top] = position;
  const { icon, sheet } = iconData;
  const style: CSSProperties = {
    width: icon.width * scale,
    height: icon.height * scale,
    backgroundImage: `url(${SHEET_URL})`,
    // 拡大するときは、シート全体も同じ倍率で大きくしてから、位置をずらす
    backgroundSize: `${sheet.width * scale}px ${sheet.height * scale}px`,
    backgroundPosition: `-${left * scale}px -${top * scale}px`,
  };
  // 絵は飾りで、名前は横に文字で出ているので、読み上げソフトには読ませない(aria-hidden)
  return <span className="poke-icon" style={style} aria-hidden="true" />;
}
