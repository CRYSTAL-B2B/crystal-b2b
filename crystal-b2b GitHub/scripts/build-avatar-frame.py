"""Рамка аватара и постер в размерах, которые реально показываются.

Рамка рисуется через border-image и берёт из картинки только полосы по краям.
Раньше ради них страница грузила весь avatar-master.png - 1,95 МБ. Здесь центр
вырезан, а сама картинка уменьшена вдвое. Мастер остаётся на месте: он нужен
скрипту и как запасной портрет, если постер не загрузился.

Полосы заданы в пикселях мастера и в CSS записаны процентами от его стороны
(1254 px), поэтому от размера итогового файла не зависят.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1] / 'public/system-avatar'
TOP, RIGHT, BOTTOM, LEFT = 110, 125, 150, 125
# Запас внутрь: сглаживание при уменьшении не должно подмешать прозрачность в рамку.
PAD = 6
FRAME_SIZE = 627
POSTER_SIZE = 576

master = Image.open(root / 'source/avatar-master.png').convert('RGBA')
width, height = master.size
hole = Image.new('RGBA', (width - LEFT - RIGHT - 2 * PAD, height - TOP - BOTTOM - 2 * PAD), (0, 0, 0, 0))
frame = master.copy()
frame.paste(hole, (LEFT + PAD, TOP + PAD))
frame.resize((FRAME_SIZE, FRAME_SIZE), Image.LANCZOS).save(
    root / 'frame/avatar-frame.webp', 'WEBP', quality=88, method=6, alpha_quality=100)

# Постер пережимается из уже одобренного. Повторный запуск его не трогает.
poster = Image.open(root / 'motion/posters/avatar-idle.webp').convert('RGB')
if poster.size != (POSTER_SIZE, POSTER_SIZE):
    poster.resize((POSTER_SIZE, POSTER_SIZE), Image.LANCZOS).save(
        root / 'motion/posters/avatar-idle.webp', 'WEBP', quality=82, method=6)
