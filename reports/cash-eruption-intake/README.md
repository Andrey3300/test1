# Cash Eruption intake — 2026-11-29

Подготовлен отдельный локальный IGT HAR cleaner, не изменение игровой математики.
Источник протокола: существующий native-клиент и mock-data.json игры21.
Живой пилот пользователя ещё не получен, совместимость не подтверждена.
Crown остаётся на тесте пользователя.

- `node --test test/cash-eruption-har-sanitizer.test.mjs`: 6/6 PASS.
- Все 47 gameplay-ответов существующих base/cash/free fixtures: игровые Population,
  Prize, FreeSpin, KeyValuePair, Ladder, Trigger, Highlight и stake поля сохранены;
  init и paytable отдельно. Без неизвестных/отклонённых значений в этих fixtures.
- Form/query payload, HAR params, JSON-строки, base64 UTF-8, сохранённые WS кадры;
  секреты/метаданные/неизвестные строки, init-only/неполные/неигровые записи,
  локальные transaction refs и oversized-body проверены unit-тестами.
- Chromium file://: выбор синтетического HAR, обязательное подтверждение, реальная
  загрузка sanitized JSON, разбор скачанного файла, отсутствие исходного SECRET,
  сброс и плохой JSON PASS. Запросов сети во время обработки/скачивания:0.
  HTTP preview тоже открыт. `browser.json`, `cleaner.png`. Временный browser-runner
  и синтетический HAR не включены в пакет/репозиторий.
- ZIP проверен package-cleaner.py, ровно2 файла: standalone index.html + README.txt.
- `node --check core.js`, `git diff --check`: PASS.

Ограничения: словарь значений основан на старых native-примерах. Новые названия,
значения/оболочки могут быть отклонены; пропуски явно считаются. Это не универсальный
IGT-cleaner, не доказательство полноты циклов/частот/теоретического RTP, не гарантия
абсолютной анонимизации. HTTP пары только внутри записи HAR; WS глобальный временной
порядок не реконструируется. Нет полных новых тестов математики, она не менялась.

Следующий шаг: оригинальное демо https://slotslaunch.com/igt/cash-eruption ,
2–3 обычных спина с Network с загрузки, очистить и проверить JSON до большой серии.
Если HAR уже есть — сначала обработать его, не запрашивать raw HAR или новые спины.
