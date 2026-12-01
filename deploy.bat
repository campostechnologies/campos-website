@echo off
set "PATH=C:\Program Files\nodejs;%APPDATA%\npm;%PATH%"
firebase deploy --only hosting
