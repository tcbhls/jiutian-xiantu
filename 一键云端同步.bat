@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================================
echo   《九天仙途》GitHub 云端双向同步工具
echo ========================================================
if "%~1"=="push" (
  node scripts/git-sync.mjs push "lead: 手动一键同步本地改动"
) else (
  node scripts/git-sync.mjs pull
)
pause
