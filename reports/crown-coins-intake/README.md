# Crown Coins / Endorphina №19 — intake v1

Создан отдельный локальный очиститель, не путать с Shining Crown/Amusnet.
Игровая математика/bridge/кошелёк №19 не менялись. Пользовательский HAR не получен,
живой пилот не проверен. Реальная полнота неизвестна, новые частоты/RTP не заявлены.

- Формат MethodInvocation сmethod/requestId/payload проверен по оригинальному
  frontend main.bundle.js (cQ/runMethodInvocation/eQ). Транспорт WebSocket JSON.
- Статическая схема из имеющихся de-identified coins-fixtures.js. Проверены все
  local losses/wins/charge, обе последовательности Royal Treasury и gamble.
  Потери featurecontent в тестах отсутствуют; balance/round/trace/credentials исключены.
- 10/10 специальных тестов PASS: сохранение native полей, HTTP/base64/WS,
  pairing scoping, init-only/empty/missing/binary/oversize, injectioncanaries,
  numerical/depth limits, CSP/standalone, полный download после согласия.
- Полный npm test:346/346PASS,0fail. Browser file:// smoke PASS после исправления
  resetUI: upload→парный START_GAME→preview безисходногоID→consent→downloadJSON→reset;
  ноль pageerror/HTTPзапросов. Это синтетическая оболочка местных сцен, НЕ живойHAR.
- ZIP:downloads/crown-coins-har-cleaner-v1.zip, только index.html иREADME.txt.

## Следующий шаг

Короткий очищенный пользовательский пилот (2–3спина) или уже записанныйжурнал.
**Некоторые HAR-экспорты не содержат WS-кадры.** При нуле START_GAME/сеток нужна
диагностика, а не ещё больше ручныхспинов. ИсходныйHAR хранить только у пользователя,
не просить rawHAR/архив/переименование. Новые значения не пропускать вслепую:
проверить безопасные счётчики/формат и при необходимости повторно очистить оригинал.
Накопительные журналы не складывать; bonussteps не считать отдельными paid.

## Воспроизведение

```
node tools/crown-coins-har-sanitizer/build-schema.mjs
python3 tools/crown-coins-har-sanitizer/package-cleaner.py
node --test test/crown-coins-har-sanitizer.test.mjs
BROWSER_MODULES=/path/to/modules node tools/crown-coins-har-sanitizer/browser-test.mjs
```

Browser-test требует отдельно установленный playwright-core/@sparticuz/chromium
и при необходимости системные sharedlibs (LD_LIBRARY_PATH); они не входят вZIP.
