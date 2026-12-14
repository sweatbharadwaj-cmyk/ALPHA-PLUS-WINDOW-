' Shwett Plus — launcher for the UPDATED build (runs from source, keeps your accounts).
' Closes the old installed app first (frees the single-instance lock), then starts the
' updated version using your real profile so WhatsApp/Telegram/etc. stay logged in.
' Netflix/Prime work here too (Widevine is available in this build).
Option Explicit
Dim sh, src, electron, profile, args
Set sh = CreateObject("WScript.Shell")
On Error Resume Next

src      = "D:\04_Windows\Windows_MultiMessenger"
electron = src & "\node_modules\electron\dist\electron.exe"
profile  = "C:\Users\shwet\AppData\Roaming\Shwet Messenger"

' Ask the old installed app to close cleanly (so it flushes storage), then wait briefly.
sh.Run "taskkill /IM ""Shwett Plus.exe""", 0, True
WScript.Sleep 1800

' Launch the updated build (hidden console; the app's own window still shows).
args = """" & electron & """ """ & src & """ --user-data-dir=""" & profile & """"
sh.Run args, 1, False
