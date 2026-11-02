@echo off
title EcoRAEE Cloud - Lanzador Local
echo ========================================================
echo        INICIANDO ECORAEE CLOUD (DESARROLLO LOCAL)
echo ========================================================
echo.

echo 1. Iniciando Backend API (Express + SQLite) en puerto 5000...
start "EcoRAEE Backend" cmd /k "node backend/server.js"

echo 2. Iniciando Frontend (Vite + React) en puerto 5173...
start "EcoRAEE Frontend" cmd /k "cd frontend && npm run dev"

echo 3. Esperando inicio de servidores...
timeout /t 3 >nul

echo 4. Abriendo la aplicacion en el navegador...
start http://localhost:5173

echo.
echo ========================================================
echo  EcoRAEE Cloud esta ejecutandose localmente!
echo  Backend:  http://localhost:5000/api/health
echo  Frontend: http://localhost:5173
echo ========================================================
echo Presione cualquier tecla para salir de este lanzador...
pause >nul

