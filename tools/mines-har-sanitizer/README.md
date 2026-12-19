# Mines (Fa Chai Gaming, игра 27009) — локальный очиститель HAR и декодер SFS2X

Откройте **`/mines-har-cleaner/`** в локальном предпросмотре сервера или распакуйте **`downloads/mines-har-cleaner-v1.zip`** и откройте `index.html` двойным щелчком в браузере.
Работает полностью в памяти браузера с жёстким CSP (`connect-src 'none'`), без интернета, без `localStorage`/`IndexedDB` и без отправки данных куда-либо.

## Как записать HAR на `https://slotslaunch.com/fa-chai/mines`

1. Откройте `https://slotslaunch.com/fa-chai/mines`.
2. **До запуска/подключения игры** нажмите `F12` → вкладка **Network** → включите **Preserve log** → выберите фильтр **All** (или **WS** + **Fetch/XHR**) → нажмите **`F5`** (перезагрузите страницу уже с открытым Network!).
   - *Почему `F5` критичен:* Fa Chai Mines работает через бинарные WebSocket-пакеты SmartFoxServer 2X (`/BlueBox/websocket`). Если DevTools открыты после установки WebSocket-соединения, Chrome не записывает WebSocket-фреймы в HAR.
3. Сыграйте короткую серию (4–6 раундов):
   - ручной проход на 3–4 безопасные клетки + **Cash Out**;
   - ручной проход до попадания на **мину**;
   - по возможности полный проход доски (например 3×3 с 8 бомбами или 3×3 с 1 бомбой);
   - переключение размера доски / числа бомб (`EV_SC_MINESWEEPER_NEXT_WIN`) и 1–2 раунда **Auto**.
4. ПКМ по списку Network → **Save all as HAR with content**.
5. Перетащите `.har` на страницу очистителя, проверьте **Панель приватности** (включая локальный поиск по домену/нику/токену/балансу), поставьте галочку и скачайте **`mines-sanitized-v1.json`** (или скопируйте через кнопки экспорта).

## Что сохраняется и что гарантированно удаляется

- **Удаляется навсегда:** URL, домены, query-строки, заголовки (`Cookie`, `Authorization`, `Set-Cookie`, `User-Agent`), IP, `NickName`, `userName`, `token`, `key`, `session`, `room`, `zone`, `gameSeqNo`, `roundId`, абсолютный баланс (`userPoint` преобразуется в относительные `balanceDelta` и `userPointRelative`), Unix-метки времени (преобразуются в `elapsedMs`), посторонний трафик HAR. Любые неизвестные строковые поля автоматически маскируются в `[REDACTED_STR]`.
- **Сохраняется:** расшифрованные команды протокола SmartFoxServer 2X (`EV_SC_GAME_INIT` с `probData`, `EV_*_MINESWEEPER_NEXT_WIN`, `EV_*_MINESWEEPER_BET*`, `EV_CS_MINESWEEPER_SPIN`, `EV_CS_MINESWEEPER_CASH_OUT`, `EV_SC_MINESWEEPER_RESULT` с пошаговой матрицей `picture`, `boardWin`, `currentStep`, `jackpotList`, `isEnd`).

## Проверки и сборка ZIP

```sh
python3 tools/mines-har-sanitizer/package-cleaner.py
node --test test/mines-har-sanitizer.test.mjs
```
