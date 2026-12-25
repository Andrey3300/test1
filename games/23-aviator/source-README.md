# Aviator (Spribe) — клиент демо-версии

Версия: v4.2.116-hotfix-3
Снято: 2026-12-25 с https://aviator-demo.spribegaming.com/ (демо-запуск через slotslaunch.com)
Только клиентские файлы. Для личного изучения.

## Что внутри

- `index.html` — точка входа
- `main.41c3b83d282727f1.js` (2.6 МБ) — ВСЯ логика клиента: Angular + PixiJS (canvas-рендер),
  состояние раундов, ставки, кэшаут, чат, provably-fair UI, магазин фрибетов. Минифицирован.
- `runtime.*.js`, `polyfills.*.js` — webpack-runtime и полифилы
- `styles.*.css` — стили интерфейса
- `Inter-*.ttf` — шрифты
- `assets/sounds/bg_music.mp3` — фоновая музыка (луп, громкость 0.1)
- `assets/sounds/sprite_audio.mp3` — звуковой спрайт (Howler). Карта (мс):
  - bet_placed: 0–522
  - fly_away:   2000–4574
  - round_start: 6000–7515
  - win:        9000–13023
  - free_bet:   15125–17125
- `assets/i18n/*.json` — 46 локалей, включая ru. Правила игры, тексты модалок,
  provably fair, чат — всё в ключах `game`, `shared`, `canvas`, `challenges`, `newChat`.
- `assets/images/canvas/` — графика игрового поля (PixiJS-манифест зашит в main.js, ищи `H1e={bundles:`):
  фон (солнце, пунктирная линия), пропеллер (prop.svg), самолёт plane-0..3.svg (кадры анимации),
  логотипы, blur под множитель, иконки часов
- `assets/images/engagement-tools/`, `assets/challenges/images/` — миссии/турниры/призы (+@2x)
- `assets/chat/icons/`, `assets/chat/img/`, `assets/icons/` — иконки чата и интерфейса
- `assets/static/avatars/v2/av-1..72.png` — аватары игрока
- `config/app-config-demo.json` — конфиг демо-серверов

## Чего здесь НЕТ (и быть не может)

Генерация коэффициентов краша, история раундов, балансы, ставки других игроков —
всё это приходит по WebSocket с серверов Spribe:
`wss://app-demo.spribegaming.com:443` (zone aviator_core), резерв app-demo2.
Клиент только рисует то, что прислал сервер. Provably-fair проверка (server seed /
client seed / nonce / SHA512) реализована на клиенте — ищи в main.js по `provably`,
`seed`, `hash`.

## Как смотреть

1. Код: открой main.js в редакторе и прогони через prettier/beautifier —
   дальше ищи по строкам (`fly_away`, `cashout`, `multiplier`, `H1e`).
2. Ассеты: открывай svg/png/mp3 напрямую.
3. Запуск: раздай папку статикой (`npx serve .`) — интерфейс загрузится,
   но без валидного token/user в URL (их выдаёт лаунч казино) WebSocket-сессия
   не установится и раунды не пойдут. Для изучения кода это не нужно.