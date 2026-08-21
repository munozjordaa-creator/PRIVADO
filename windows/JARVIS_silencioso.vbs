' Compatibilidad con instalaciones antiguas.
' 0.7.6 usa directamente pythonw.exe en el acceso directo de Inicio, pero
' este VBS sigue funcionando si alguien ya tenia un acceso directo a el.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
carpeta = fso.GetParentFolderName(WScript.ScriptFullName)
raiz = fso.GetAbsolutePathName(carpeta & "\..")
sh.CurrentDirectory = raiz

' pyw.exe usa el launcher de Python y evita una consola visible.
' Si no existe, Windows simplemente no arranca nada; el instalador 0.7.6
' crea un enlace con la ruta absoluta y es el metodo recomendado.
sh.Run "pyw -3 """ & raiz & "\main.py"" --startup", 0, False
