@echo off
setlocal
pushd "%~dp0"
node beheer.mjs start
if errorlevel 1 pause
popd
endlocal
