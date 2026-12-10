@echo off
setlocal
cd /d "%~dp0"
rem One-command setup from a checkout: fetches the pinned build tools, then asks a few questions,
rem builds, and starts the application. Pass --yes to accept saved answers or defaults without questions.
call "%~dp0download-dependencies.bat" /s
if errorlevel 1 (
  echo Fetching the build tools failed. Fix the problem shown above and run setup.bat again.
  exit /b 1
)
for /f "usebackq delims=" %%N in (`powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$v=(Get-Content -Raw '%~dp0dependencies.json' | ConvertFrom-Json).node.version; Join-Path $env:LOCALAPPDATA ('MaterialFileEncryptor-BuildTools\node-v'+$v+'-win-x64\node.exe')"`) do set "SETUP_NODE=%%N"
if not exist "%SETUP_NODE%" (
  echo The pinned Node.js was not found after fetching the build tools.
  exit /b 1
)
"%SETUP_NODE%" "%~dp0scripts\setup.mjs" %*
exit /b %ERRORLEVEL%
