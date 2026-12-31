@echo off
cd /d "%~dp0"
dotnet build manager\Manager.csproj -c Release --nologo -v:q
if errorlevel 1 (pause & exit /b 1)
start "" "manager\bin\Release\net10.0-windows\EasyBlogManager.exe"
