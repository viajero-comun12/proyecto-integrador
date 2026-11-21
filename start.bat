@echo off
title EcoRAEE Cloud - Lanzador Local (FastAPI + React)
echo ========================================================
echo        INICIANDO ECORAEE CLOUD (DESARROLLO LOCAL)
echo ========================================================
echo.

echo 1. Iniciando Backend API (Python / FastAPI) en puerto 5000...
start "EcoRAEE Backend (FastAPI)" cmd /k "python backend/run.py"

echo 2. Iniciando Frontend (Vite + React) en puerto 5173...
start "EcoRAEE Frontend" cmd /k "cd frontend && npm run dev"

echo 3. Esperando inicio de servidores...
timeout /t 3 >nul

echo 4. Abriendo la aplicacion en el navegador...
start http://localhost:5173

echo.
echo ========================================================
echo  EcoRAEE Cloud esta ejecutandose localmente!
echo  Backend FastAPI: http://localhost:5000/api/health
echo  Swagger UI Docs: http://localhost:5000/docs
echo  Frontend React:  http://localhost:5173
echo ========================================================
echo Presione cualquier tecla para salir de este lanzador...
pause >nul
