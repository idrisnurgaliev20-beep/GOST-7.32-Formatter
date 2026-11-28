@echo off
chcp 65001 >nul
echo === Сборка GOST Doc Studio в .exe (Tauri 2.0) ===
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [Ошибка] Не найден Node.js. Установите Node.js LTS с https://nodejs.org/
    pause
    exit /b 1
)
where cargo >nul 2>nul
if %errorlevel% neq 0 (
    echo [Ошибка] Не найден Rust/Cargo. Установите Rustup с https://rustup.rs/
    pause
    exit /b 1
)
echo [1/2] Установка зависимостей Tauri CLI...
call npm install
if %errorlevel% neq 0 exit /b 1

echo [2/2] Компиляция Windows .exe / NSIS-установщика...
call npm run build
if %errorlevel% neq 0 exit /b 1

echo === Готово! Итоговый .exe находится в src-tauri\target\release\bundle\nsis\ ===
pause
