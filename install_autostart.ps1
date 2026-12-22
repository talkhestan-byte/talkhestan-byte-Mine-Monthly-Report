# Run PowerShell as Administrator from the extracted project folder.
$ErrorActionPreference = 'Stop'
$Project = Split-Path -Parent $MyInvocation.MyCommand.Path
$Launcher = Join-Path $Project 'start_mine_report.vbs'
$Pythonw = Join-Path $Project '.venv\Scripts\pythonw.exe'
$Main = Join-Path $Project 'main.py'
$TaskName = 'MineMonthlyReport'
if (-not (Test-Path $Launcher)) { throw "Launcher not found: $Launcher" }
if (-not (Test-Path $Pythonw)) { throw "Virtual environment not found. Run run.bat once first, then run this installer again." }
if (-not (Test-Path $Main)) { throw "main.py not found." }
$Wscript = Join-Path $env:WINDIR 'System32\wscript.exe'
$Action = New-ScheduledTaskAction -Execute $Wscript -Argument ('"' + $Launcher + '"') -WorkingDirectory $Project
$Trigger = New-ScheduledTaskTrigger -AtStartup
$Principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RestartCount 20 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Principal $Principal -Settings $Settings -Description 'Starts the Mine Monthly Report web application on port 8090 at Windows startup.' -Force | Out-Null
Write-Host 'Task installed. Starting the application now...'
Start-ScheduledTask -TaskName $TaskName
Write-Host 'Done. Open http://127.0.0.1:8090 on the server.'
Write-Host 'Initial admin credentials, if this is the first run, are saved in data\initial_admin_credentials.txt'
