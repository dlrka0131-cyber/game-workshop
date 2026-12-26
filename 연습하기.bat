@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:8796/teacher.html
python -m http.server 8796 --bind 127.0.0.1
