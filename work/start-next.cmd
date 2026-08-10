@echo off
cd /d C:\Users\LOOK\Documents\Codex\2026-08-05\files-mentioned-by-the-user-prompt
set "PATH=C:\Users\LOOK\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
"C:\Users\LOOK\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" "node_modules\next\dist\bin\next" dev -p 3000 > "work\next-dev-shell.out.log" 2> "work\next-dev-shell.err.log"
