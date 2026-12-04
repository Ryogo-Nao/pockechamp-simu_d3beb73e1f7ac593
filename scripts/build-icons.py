"""アプリのアイコン画像を作るプログラム。

    使い方:  python3 scripts/build-icons.py

assets/app-icon-source.jpg(元の絵、正方形)から、ホーム画面などで使う大きさの画像を作って
public/icons/ に書き出す。元の絵を差し替えたら、もう一度実行する。
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets" / "app-icon-source.jpg"
OUT = ROOT / "public" / "icons"

# 元の絵の外側は白いので、余白を足すときも白にする
BACKGROUND = (255, 255, 255)


def save(size: int, name: str, padding: float = 0.0) -> None:
    """size × size の画像を作る。padding は、まわりに足す余白の割合(片側)"""
    source = Image.open(SOURCE).convert("RGB")
    inner = round(size * (1 - padding * 2))
    canvas = Image.new("RGB", (size, size), BACKGROUND)
    picture = source.resize((inner, inner), Image.LANCZOS)  # LANCZOS: 縮めても、なるべくくっきり残す方法
    offset = (size - inner) // 2
    canvas.paste(picture, (offset, offset))
    canvas.save(OUT / name, optimize=True)
    print(f"  {name} ({size}x{size})")


OUT.mkdir(parents=True, exist_ok=True)
print("アイコンを作ります → public/icons/")
save(180, "apple-touch-icon.png")  # iPhone のホーム画面(角は iPhone が丸める)
save(192, "icon-192.png")  # Android などのホーム画面
save(512, "icon-512.png")  # インストール画面などの大きい表示
# Android は丸や角丸に切り抜くので、絵が欠けないよう、まわりに余白を足した版も用意する
save(512, "icon-maskable-512.png", padding=0.1)
save(32, "favicon-32.png")  # ブラウザのタブ
