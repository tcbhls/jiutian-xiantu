@echo off
chcp 65001 >nul
title 九天仙途 · 一键开发热调试（免装APK · 自动热重编）
cd /d "%~dp0"
echo 正在启动热监听开发服务器，并自动打开浏览器...
start "" "http://localhost:8765/jiutian-3d/dist/index.html"
node serve.mjs 8765 --watch
pause
