@echo off
:: material-file-encryptor launcher
setlocal EnableExtensions
for /f "tokens=2 delims=:." %%a in ('chcp') do set "MFE_CP=%%a"
>nul chcp 65001
call "/tmp/mfe-path-c7VtSC/MaterialFileEncryptor/app-1.0.0/MaterialFileEncryptor.exe" %*
set "MFE_EXIT=%ERRORLEVEL%"
>nul chcp %MFE_CP%
exit /b %MFE_EXIT%
