Option Explicit
Dim fso, shell, folder, pythonw, mainpy, logpath, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
pythonw = folder & "\.venv\Scripts\pythonw.exe"
mainpy = folder & "\main.py"
logpath = folder & "\data\startup.log"
If Not fso.FileExists(pythonw) Then
  WScript.Quit 2
End If
If Not fso.FileExists(mainpy) Then
  WScript.Quit 3
End If
shell.CurrentDirectory = folder
cmd = """" & pythonw & """ """ & mainpy & """"
shell.Run cmd, 0, False
