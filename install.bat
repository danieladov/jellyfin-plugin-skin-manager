@ECHO OFF
echo This will not work if you have installed Jellyfin to a custom location.
set /p ask=Enter 'X' to continue or 'C' to cancel: 
if /i "%ask%" neq "x" goto:eof

echo Starting build and install...
dotnet publish Jellyfin.Plugin.SkinManager\Jellyfin.Plugin.SkinManager.csproj --configuration Release --output bin
if errorlevel 1 goto:eof

if not exist "C:\ProgramData\Jellyfin\Server\plugins\SkinManager" mkdir "C:\ProgramData\Jellyfin\Server\plugins\SkinManager"
copy /Y bin\Jellyfin.Plugin.SkinManager.dll "C:\ProgramData\Jellyfin\Server\plugins\SkinManager\"
