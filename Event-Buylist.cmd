@echo off
setlocal
title Event Buylist
wsl.exe -d Ubuntu --exec python3 /home/kiwijapon/work/event-buylist/image_server.py
if errorlevel 1 pause
