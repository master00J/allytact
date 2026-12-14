@echo off
setlocal
pushd "%~dp0"
node beheer.mjs herstel
pause
popd
endlocal
