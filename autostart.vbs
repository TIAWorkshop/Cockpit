' MyBookmarks: start the local service hidden (no window, no browser).
' Used by the Startup shortcut created by install-autostart.cmd.
Set sh = CreateObject("WScript.Shell")
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.Run "cmd /c """"" & dir & "\start-bookmarks.cmd"" /silent""", 0, False
