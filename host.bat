@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 or later is required. The registry was not started. 1>&2
  exit /b 1
)
node.exe "%~dp0scripts\host-registry.mjs" %*
exit /b %errorlevel%
