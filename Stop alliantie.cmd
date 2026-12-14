@echo off
setlocal
pushd "%~dp0"
node beheer.mjs stop
if errorlevel 1 pause
popd
endlocal
