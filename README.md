# GOST Doc Studio (Windows .EXE / Tauri 2.0)

Модульная архитектура генератора документов по ГОСТ 7.32-2017, подготовленная для сборки в нативное Windows-приложение (`.exe`).

## Структура проекта

- `src/index.html` — основной каркас интерфейса
- `src/css/styles.css` — стили листов А4 и защита от инверсии тёмной темы
- `src/js/config.js` — ключи `localStorage` и полный системный промпт тегирования ГОСТ
- `src/js/api-client.js` — `UniversalApiClient` (Anthropic, Gemini, OpenAI) + проверка соединения `ping`
- `src/js/parser.js` — AST-парсер заголовков, формул, таблиц с `\|`, сносок, кода и SVG
- `src/js/math-svg.js` — нормализация SVG и конвертер формул в OMML
- `src/js/docx-builder.js` — сборка валидного OpenXML `.docx` архива
- `src/js/norm-control.js` — Vision-нормоконтроль с лимитом до 3 кадров и сжатием JPEG
- `src/js/ui.js` — управление интерфейсом, предпросмотром А4, дописыванием глав и откатом
- `src-tauri/` — конфигурация нативной обёртки Tauri 2.0 для Windows
- `build-exe.bat` — локальный скрипт сборки в `.exe` на Windows
- `.github/workflows/build-exe.yml` — автоматическая облачная сборка `.exe` через GitHub Actions

## Как собрать `.exe`

### Способ 1: Локально на Windows
1. Установите **Node.js LTS** и **Rust (rustup)**.
2. Запустите `build-exe.bat`.
3. Готовый установщик `.exe` появится в папке `src-tauri/target/release/bundle/nsis/`.

### Способ 2: В облаке через GitHub Actions
1. Загрузите содержимое архива в репозиторий GitHub.
2. Откройте вкладку **Actions** → **Build Windows EXE (Tauri)** → **Run workflow**.
3. Скачайте готовый `.exe` из раздела **Artifacts**.
