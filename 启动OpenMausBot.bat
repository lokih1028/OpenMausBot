@echo off
chcp 65001 >nul
title OpenMausBot 汉化版启动器
echo ========================================================
echo          OpenMausBot 简体中文汉化版 一键启动器
echo ========================================================
echo.
cd /d "%~dp0"
node scripts/start-all.mjs
pause
