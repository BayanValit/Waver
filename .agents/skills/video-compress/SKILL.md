---
name: video-compress
description: Использовать при сжатии видео для публикации во Figma Community до ≤10 МБ: size-targeted кодирование через ffmpeg (two-pass с расчётом битрейта из длительности), проверка результата. Когда просят «сожми видео», «унитжи в 10 МБ», «сделай видео для листинга».
---

# Видео → ≤10 МБ для Community-листинга

Цель: mp4 (H.264 + AAC, faststart) ≤ 10 МБ для карусели. Сейчас в репо:
`docs/video/waver-testing.mp4` (5.98 МБ — проходит) и `waver-testing.mov`
(20.4 МБ — исходник).

**ffmpeg на машине НЕ установлен** (проверено 23 дек 2026): сначала
`brew install ffmpeg`.

## Size-targeted метод (two-pass)

```
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 IN.mov)
KBPS=$(( (10*1024*1024*8) / DUR / 1000 - 128 ))   # 10 МиБ × 8 бит / сек / 1000 − 128 кбит/с на аудио
ffmpeg -y -i IN.mov -c:v libx264 -b:v ${KBPS}k -pass 1 -an -f null /dev/null
ffmpeg -y -i IN.mov -c:v libx264 -b:v ${KBPS}k -pass 2 -c:a aac -b:a 128k -movflags +faststart OUT.mp4
rm -f ffmpeg2pass-0.log ffmpeg2pass-0.log.mbtree   # артефакты pass 1 в cwd
```

- Для очень крупных исходников в pass 2 добавить `-vf scale=-2:1080`.
- Если важнее качество, чем точный размер: one-pass `-crf 26 -preset slow`,
  затем мерить размер; не влезло — поднять crf и повторить.

## Проверка (обязательна)

- `ls -l OUT.mp4` ≤ 10 МБ — верить числу, не глазу.
- `ffprobe -v error -show_entries format=duration,size,bit_rate -of default OUT.mp4`;
  фрагмент глазами (соун ON — звук здесь суть).

## Фолбэк без ffmpeg

`/usr/bin/avconvert -p <preset> -s IN.mov -o OUT.mp4` — только фиксированные
пресеты (список: `avconvert --help`). Размер оценивать как битрейт пресета ×
длительность + аудио; не влезает в 10 МБ — пресет ниже классом или обрезка
`--duration`.

## Ловушки

- Битрейт считается из длительности: длинное видео = низкий битрейт = мыло.
  Лучшая стратегия — сначала обрезать (`-t` / `--duration`), а не жать дальше.
- Исходник mov не перезаписывать; результат — рядом, новым именем.