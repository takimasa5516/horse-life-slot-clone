@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 競走馬人生スロット（ローカル版）を起動しています...
python server.py --port 8766
pause
