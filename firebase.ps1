$env:Path = "C:\Program Files\nodejs;$env:APPDATA\npm;" + $env:Path
& "$env:APPDATA\npm\firebase.cmd" @args
