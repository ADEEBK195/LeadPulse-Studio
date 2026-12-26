@echo off
title LeadPulse - LinkedIn Data Scraper and Enricher
cd /d "%~dp0bulk-enricher-app"

node -v >nul 2>&1
if %ERRORLEVEL% neq 0 goto :NO_NODE

echo Starting LeadPulse Studio on http://localhost:3000 ...
start http://localhost:3000
node server.js
pause
exit /b

:NO_NODE
echo ==========================================================
echo [!] Node.js is not installed on this computer.
echo.
echo To run this Bulk Web App, please install Node.js:
echo Download from: https://nodejs.org/
echo.
echo NOTE: If you only want to use the Chrome Extension inside
echo Sales Navigator, you do NOT need Node.js!
echo Simply load the 'chrome-extension' folder in Chrome.
echo ==========================================================
echo.
pause
exit /b
