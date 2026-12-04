@echo off
setlocal
echo === Membangun TimbangNusa Windows (.exe) ===
call npm install
if errorlevel 1 exit /b 1

call npm install --no-save electron@^35.0.0 electron-builder
if errorlevel 1 exit /b 1

call npm run build
if errorlevel 1 exit /b 1

call npx electron-builder --win --x64 --config electron-builder.json
if errorlevel 1 exit /b 1

echo.
echo Selesai! File .exe tersedia di folder release\
pause
