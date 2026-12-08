# Showdown 一覧用アイコン

- 取得日: 2026-12-08
- 画像: https://play.pokemonshowdown.com/sprites/pokemonicons-sheet.png?v22 (480×4110、40×30のアイコンが横12個ずつ並んだ1枚の画像)
- 位置の対応表: `icon-map.json`。Showdown の `js/battle-dex-data.js`(BattlePokemonIconIndexes)と `data/pokedex.json` から作成
  - キーはポケモンのID(アプリのIDと同じ形式。例: `garchomp`、`rotomwash`、`charizardmegax`)
  - `left` / `top` が、シートの中でそのアイコンが始まる位置(ピクセル)
- 画像の利用条件は明記されていない。画像の権利は株式会社ポケモンにある。公開リポジトリに入れるかは未定
- 画像の最後の7行(位置1560〜1643)は、ファンが作った架空のポケモン(Smogon の「CAP」)のアイコン。2026-12-08 に対応表から外した(82件)。公式のポケモンは位置1451までに収まっている
