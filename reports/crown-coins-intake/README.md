# Crown Coins / Endorphina — повторная очистка v2 проверена

**Пилот принят как исходные данные, не как приёмка игры или её математики.**
Новые спины, повторный бонус и ещё одна очистка сейчас не требуются.

- Получен `crown-coins-sanitized.json`, версия cleaner-2.
- Проверены все **157 пар**: method, requestRef, transport, replyTo и порядок;
  нет повторного использования ссылки на запрос, непарных сообщений и открытого
  цикла в конце. 56 START_GAME/ответов, все 56 с сеткой 3×3.
- Все 56 циклов закрыты в сохранённом порядке: 13 сразу FINISHED, 43 через
  END_GAME/FINISHED. Одна ставка 0.05, номинал 0.01, 5 линий, bet_per_line 1.
- Royal Treasury: все 10 шагов, счётчик попыток до 0, завершение обоих features,
  итог 130 кредитов = 1.30 (26×ставки), затем два обычных спина.
- 0 отклонённых значений; 155 неизвестных полей оказались **все null**
  (154 под betting_param, 1 root). Не копировали неизвестные имена и не расширяли
  allowlist. Нельзя утверждать наличие неизвестных необязательных полей при replay,
  но непустые значения под этими счётчиками не удалялись.
- WebSocket bodyIssues пуст. Все 95 ошибок JSON, 15 отсутствующих тел и 7 других
  текстовых тел относятся к HTTP, а не к сохранённым игровым WS-сообщениям.
- Сравнение с предыдущим экспортом: все 314 игровых payload сохранены без изменений;
  исправились ссылки на пары. Накопительные экспорты **не складываются**: это те же
  56 спинов, не 112. Исходные ID и rawHAR в Git не добавлены.

Числовые отчёты: `pilot-v2-audit.json`, `pilot-v2-validation.json`. Подтверждена
пригодность этих сохранённых игровых сцен и завершение бонуса, не точные provider
вероятности/RTP, не длительность анимации и не поведение будущей локальной модели.
Математика/bridge/кошелёк №19 этой проверкой не изменялись. Переход к реализации —
отдельный следующий этап; новых игровых изменений здесь нет.

## История: первый экспорт и исправление v2

## Получен пилот v1; выпущен cleaner v2

56START_GAME запросов/ответов, все56ответов содержат3×3сетку. Одна ставка0.05:
bet_per_line1×5линий×denom0.01.13startответов сразуFINISHED и43END_GAME/FINISHED
в сохранённомпорядке. СырыеID не сохранились, **не заявляем157проверенныхпар**.
Все157requestRef разошлись сответами; вv1ключ включал typeofid, а nativefrontend
register/get/unregisterMethodInvocation используетid.toString(). Это проверенная
ошибкаочистителя и вероятное объяснение массовогорасхождения; подтвердить именно
живыеID нужно повторнойочисткой исходногоHAR. Не переигрыванием серии.

Royal Treasury: запускseq274,START_FEATURE278,10шагов280…298. Tries
3/3/2/1/3/2/3/2/1/0,winCredits60/85/85/85/125/125/130/130/130/130.
END_GAME302:обаfeatureFINISHED,tries0,130кредитов×0.01=1.30 (26×ставки).
После завершения дваобычныхспина. Длительность«полчаса» — со словпользователя;
вочищенномJSON нетtimestamps, поэтому не подтверждаем замером и не объявляем
локальныйbugисправленным. Ни providerRTP, ни частоты изэтой серии не оцениваются.

v1:0rejectedValues;155unknownFields (154betting_param,1root). Ихимена/значения
неэкспортированы, безопасностьallowlist нерасширялась наугад. v2добавляет только
счётчики типовподразрешённымродителем и HTTP/WSразбивкуошибокпарсинга.95malformedBodies
вv1могут относиться кнеигровымHTTPресурсам; безразбивки это неизвестно.
`pilot-v1-audit.json` — числоваясводка,неполныйJSONпользователя. Исходныйuploadне
добавлялсявGit. Полныйsavedpayload немодифицировался, пары поочередности нестроились.

**Предыдущий шаг (уже выполнен):** `downloads/crown-coins-har-cleaner-v2.zip` → тотжеисходныйHAR →
новыйJSON. Новыеспины/бонус/записьнетребуются. Даннаяправка не меняетматематику№19.
13специальныхтестовPASS,включаяnumber/stringID иsafeсчётчики; file://UIsmokePASS.
Полныйnpm testпослеv2:349/349PASS,0fail (34576мс).

---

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
