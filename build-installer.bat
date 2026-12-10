@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build.ps1" -Installer
set "BUILD_RESULT=%ERRORLEVEL%"
rem A local build ends with a normal GitHub release, like the Windows workflow publishes.
rem It is skipped inside GitHub Actions (the workflow publishes there) and when MFE_LOCAL_RELEASE=0.
if not "%BUILD_RESULT%"=="0" goto finish
if defined GITHUB_ACTIONS goto finish
if "%MFE_LOCAL_RELEASE%"=="0" goto finish
node "%~dp0scripts\publish-local-release.mjs"
set "BUILD_RESULT=%ERRORLEVEL%"
:finish
if /i "%~1"=="/s" goto done
if /i "%~1"=="--silent" goto done
if "%SILENT%"=="1" goto done
pause
:done
exit /b %BUILD_RESULT%
