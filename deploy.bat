@echo off
setlocal

set "REMOTE=felipepipe@192.168.0.107"
set "REMOTE_DIR=/var/www/felipebertoldi"

rem The plain CV in index.html (no-JS visitors, search engines, print) comes from data/.
node tools\build-static.js
if errorlevel 1 exit /b %errorlevel%

ssh "%REMOTE%" "mkdir -p '%REMOTE_DIR%' && rm -rf '%REMOTE_DIR%'/*"
if errorlevel 1 exit /b %errorlevel%

scp -r index.html cv.html assets css js data "%REMOTE%:%REMOTE_DIR%"
if errorlevel 1 exit /b %errorlevel%

ssh "%REMOTE%" "if grep -rqi 'todo' '%REMOTE_DIR%/js'; then echo ERROR: remote js still contains todo; exit 1; fi"
if errorlevel 1 exit /b %errorlevel%

echo Deploy completed. If the browser still shows old content, press Ctrl+F5.

endlocal
