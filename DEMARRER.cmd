@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Installez Node.js 22.12 ou plus recent puis relancez ce fichier.
  pause
  exit /b 1
)
if not exist node_modules (
  call npm.cmd ci
  if errorlevel 1 goto erreur
)
call npm.cmd run build
if errorlevel 1 goto erreur
echo.
echo Ouvrez http://127.0.0.1:4000 dans votre navigateur.
echo Gardez cette fenetre ouverte. Ctrl+C pour arreter.
call npm.cmd start
if errorlevel 1 goto erreur
exit /b 0
:erreur
echo.
echo Le demarrage a echoue. Consultez le message ci-dessus et LISEZMOI.md.
pause
exit /b 1
