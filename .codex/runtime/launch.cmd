@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
set "ERRORLEVEL="
set "check=%~dp0check.cjs"
set "server=%~dp0..\tools\server.mjs"

rem Try the runtime provided by the desktop host, then its installed copies.
set "candidate=%CODEX_MCP_NODE_PATH%"
call :probe && goto run
set "candidate=%CODEX_BROWSER_USE_NODE_PATH%"
call :probe && goto run
if defined CODEX_ELECTRON_RESOURCES_PATH (
  set "candidate=%CODEX_ELECTRON_RESOURCES_PATH%\cua_node\bin\node.exe"
  call :probe && goto run
)
for %%I in ("%CODEX_APP_RUNTIME_CLI_PATH%" "%CODEX_CLI_PATH%") do if not "%%~I"=="" (
  set "candidate=%%~dpIcua_node\bin\node.exe"
  call :probe && goto run
)
if defined LOCALAPPDATA for /d %%D in ("%LOCALAPPDATA%\OpenAI\Codex\runtimes\cua_node\*") do (
  set "candidate=%%~fD\bin\node.exe"
  call :probe && goto run
)
for %%D in ("%XDG_CACHE_HOME%" "%USERPROFILE%\.cache") do if not "%%~D"=="" (
  set "candidate=%%~D\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
  call :probe && goto run
)

rem Search PATH explicitly so a node.exe in the translation folder cannot win.
set "search=%PATH:"=%"
for %%I in (node.exe) do set "candidate=%%~$search:I"
call :probe && goto run
echo CLIFF needs Node.js 22.14 or later. Update Codex or install Node.js, then restart Codex. 1>&2
exit /b 127

:probe
if not defined candidate exit /b 1
if /i not "%candidate:~-4%"==".exe" exit /b 1
if not "%candidate:~1,2%"==":\" if not "%candidate:~1,2%"==":/" exit /b 1
if not exist "%candidate%" exit /b 1
"%candidate%" --no-global-search-paths "%check%" <nul >nul 2>&1
exit /b %errorlevel%

:run
"%candidate%" --no-global-search-paths "%server%"
exit /b %errorlevel%
