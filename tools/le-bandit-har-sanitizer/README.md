# Le Bandit (Hacksaw Gaming, игра 1309) — автономный очиститель HAR и анализатор спинов

Распакуйте `downloads/le-bandit-har-cleaner-v1.zip` и откройте `index.html` в браузере (или используйте локальный предпросмотр).
Установка и интернет не нужны: страница работает полностью в памяти браузера с жёстким CSP (`connect-src 'none'`), без `localStorage`/`IndexedDB` и без отправки данных куда-либо.

## Как записать HAR на `demo-slots.vip/ru/slots/le-bandit` или `slotslaunch.com`

1. Откройте страницу игры (`https://demo-slots.vip/ru/slots/le-bandit` или `https://slotslaunch.com/hacksaw-gaming/le-bandit`) и **до начала вращений** откройте DevTools (`F12`) → вкладка **Network** → включите **Preserve log** и выберите фильтр **All** (на агрегаторах игра открывается внутри `iframe`, поэтому нельзя фильтровать запросы только по домену сайта).
2. Сделайте тестовую серию (5–10 обычных спинов для быстрой проверки; 300–1000+ спинов для анализа каскадов, золотых квадратов, радуги и бонусов). При желании можно отдельно протестировать **FeatureSpins™** (`mod_bonus` 3×, `mod_activator` 50×) и **Bonus Buy** (`fs_consume` 100×, `fs_progressive` 250×) — очиститель автоматически разделяет статистику по режимам. После крупного выигрыша или бонуса дождитесь окончания презентации (запроса `win_presentation_complete`).
3. Правой кнопкой по списку Network → **Save all as HAR with content**.
4. Перетащите файл на страницу очистителя, проверьте **Панель приватности** (включая локальный поиск по паролю, домену, токену, `sessionUuid` или балансу), изучите аналитику и скачайте **`le-bandit-sanitized-v1.json`** (или `le-bandit-diagnostic-v1.json`, если валидных спинов 6×5 не найдено). Если окно предпросмотра (`iframe`) блокирует скачивание файла, используйте кнопки **«Скопировать весь JSON»**, **«Скопировать сводку аналитики»** или **«Показать весь JSON для Ctrl+C»**.

## Что сохраняется и что гарантированно удаляется

**Поддерживается только Le Bandit (Hacksaw Gaming, игра 1309)**: запросы и ответы `/play/bet`, `/meta/gameInfo`, публичные параметры `/play/authenticate`, а также переименованные прокси-URL агрегаторов (распознаются по структуре 6×5 сетки `Le Bandit`, событиям `etn` и таблице выплат с `ACTIVATOR`/`COLLECT`), proxy query wrappers (`?url=...`), обёртки `{ data | result | response | payload }` и `base64`-кодирование в HAR. Записи других игр Hacksaw (`gameId ≠ 1309` или сетка, отличная от `6×5`) автоматически отбрасываются.

**Удаляется и не попадает в экспорт:**
- URL, домены, query-параметры (`?token=...`, `?partner=...`), заголовки (`Cookie`, `Authorization`, `User-Agent`), IP;
- идентификаторы и токены (`sessionUuid`, `playerId`, `name`, `token`, `partnerId`, `partner`, `offerId`, `promotionId`, `seq`, `cheatCode`, `rngs`, `customData`);
- балансы и валютные/персональные поля (`accountBalance`, `realBalance`, `bonusBalance`, `currencyCode`, `country`, `languageCode`, `serverTime`, `freeRoundOffer`, `progressionData`, `ongoingRounds`, `statusMessage`);
- все посторонние запросы HAR (`slotslaunch.com`, статика, аналитика, другие игры).
- `roundId` заменяются последовательными локальными ссылками `round-1`, `round-2`, ... (связь между запуском раунда и подтверждением `win_presentation_complete` сохраняется без исходного ID).

**Что извлекается из проверенной схемы `1309/1.26.2` (`main.js`, `hacksaw-casino.min.js`, `bandit-fixtures.js`):**
- запросы `/play/bet`: `bets` (`betAmount`, `buyBonus`), `continueInstructions.action` (`win_presentation_complete`, `hold`), `autoplay`;
- события `round.events`: `et`, `etn` (`reveal`, `collapse`, `feature_enter`, `feature_upgrade`, `feature_exit`, `fs_*_reveal`, `fs_*_collapse`, `max_win_reached`), `en`, `ba`, `bc`, `wa`, `wc`, `awa`, `awc`;
- состояние поля `c`: `reelSet`, `stops` (6 барабанов), `grid` (32-символьная строка сетки `6×5`, `charCode - 40`), `bonusFeatureWon`, `bonusFeatureCount` и проверенные `actions` (`gridwin`, `remove`, `activator`, `activePositions`, `replace`, `collect`, `mult`, `cashWin`, `bonusfeaturewon`, `bonusFeatureUpgrade`, `retrigger`);
- таблица выплат `/meta/gameInfo`: `reelSets`, `symbols`, `lines`, `baseBetLevel`, `rtp`, `hitFrequency`, `oddsOfMaxWin`, `maximumWinMultiplier`, `jackpotSizeCents`, `gameSpecificInfo`;
- публичные настройки `/play/authenticate`: `betLevels`, `defaultBetLevel`, `autoplayAlternatives`, `bonusGames` (`bonusGameId`, `betCostMultiplier`, `expectedRtp`), `maxFeatureCost`, `maxFeatureSpinCost`, `maxExposure`.

## Проверки и сборка ZIP

```sh
python3 tools/le-bandit-har-sanitizer/package-cleaner.py
node --test test/le-bandit-har-sanitizer.test.mjs
```

Лимиты: файл до 128 МиБ, тело до 4 МиБ, до 200 000 записей HAR.
Отправляйте и делитесь только очищенным JSON, **никогда не отправляйте сырой HAR**.
