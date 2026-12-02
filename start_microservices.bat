@echo off
title EcoRAEE Cloud - Microservicios Políglotas (Docker Compose)
echo ========================================================================
echo   INICIANDO ARQUITECTURA DE MICROSERVICIOS POLIGLOTAS (DOCKER COMPOSE)
echo ========================================================================
echo.
echo  Contenedores:
echo   1. api-gateway        (NGINX Alpine)       -^> Puerto 5000
echo   2. ms-core-python     (Python 3.11 FastAPI)-^> Puerto 5001
echo   3. ms-dijkstra-go     (Go 1.22 Golang)     -^> Puerto 5002
echo   4. ms-centros-node    (Node.js 20 Express) -^> Puerto 5003
echo   5. ms-auditoria-java  (Java 17 HttpServer) -^> Puerto 5004
echo   6. redis-cache        (ElastiCache Redis)  -^> Puerto 6379
echo.

docker compose up --build -d
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Verifica que Docker Desktop este abierto y en ejecucion.
    pause
    exit /b 1
)

echo.
docker compose ps
echo.
echo ========================================================================
echo  Plataforma lista en: http://localhost:5000/api/health/diagnostics
echo  Para ejecutar pruebas: .\test-microservices.ps1
echo ========================================================================
pause
