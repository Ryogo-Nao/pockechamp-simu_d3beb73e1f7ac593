// ポケモンの一覧用アイコン(Pokémon Showdown の pokemonicons-sheet.png)を、アプリで使える形にするプログラム。
//
//   使い方:  npm run icons:build
//
// アイコンは、たくさんの小さな絵を1枚に並べた画像(スプライトシート)になっている。
// 1体ずつ切り分けず、画面では「40×30 の窓」から大きな画像をのぞき、窓の位置をずらして表示する。
// このプログラムは、その「窓の位置」の表から、アプリで使うポケモンの分だけを抜き出す。
//
//   入力  assets/showdown-icons/icon-map.json   … ポケモンのID → シートの中の位置(全1417件)
//         assets/showdown-icons/pokemonicons-sheet.png
//         src/data/pokemon.json                  … アプリで扱うポケモン(メガシンカ後の姿を含む)
//   出力  src/data/pokemon-icons.json            … アプリで使うIDの分だけの位置
//         public/pokemon-icons.png               … シートをそのまま写したもの(公開するファイル)
//
// アプリのポケモンにアイコンが見つからないときは、一覧にして知らせる(処理は止めない)。

import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = path.join(ROOT, 'assets', 'showdown-icons');

const iconMap = JSON.parse(await readFile(path.join(SOURCE_DIR, 'icon-map.json'), 'utf8'));
const pokemon = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'pokemon.json'), 'utf8'));

// アプリで使う姿のID: ポケモンそのものと、メガシンカ後の姿。
// 同じメガシンカを持つ姿がある(ゲッコウガ と ゲッコウガ(きずなへんげ))ので、Set で重なりを除く
const ids = [...new Set(pokemon.flatMap((species) => [species.id, ...species.megaForms.map((form) => form.id)]))];

const positions = {};
const missing = [];
for (const id of ids) {
  const entry = iconMap[id];
  if (!entry) {
    missing.push(id);
    continue;
  }
  positions[id] = [entry.left, entry.top]; // [左からの位置, 上からの位置](ピクセル)
}

const output = {
  _readme: 'npm run icons:build が assets/showdown-icons/ から作るファイルです。手で編集しないでください。',
  // 1つのアイコンの大きさと、シート全体の大きさ(ピクセル)
  icon: { width: 40, height: 30 },
  sheet: { width: 480, height: 4110 },
  positions,
};
await writeFile(path.join(ROOT, 'src', 'data', 'pokemon-icons.json'), JSON.stringify(output) + '\n');
await copyFile(path.join(SOURCE_DIR, 'pokemonicons-sheet.png'), path.join(ROOT, 'public', 'pokemon-icons.png'));

console.log(`アイコンの位置を書き出しました: ${Object.keys(positions).length} / ${ids.length} の姿`);
if (missing.length > 0) {
  console.log(`アイコンが見つからない姿 (${missing.length}件): ${missing.join(', ')}`);
  console.log('  → assets/showdown-icons/icon-map.json に足すか、名前の付け方の違いを確かめてください');
}
