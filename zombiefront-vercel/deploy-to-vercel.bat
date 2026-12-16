@echo off
rem Puts ZombieFront on Vercel. The first run opens your browser to sign in to Vercel.
cd /d "%~dp0"
call npx --yes vercel@latest --prod
pause
