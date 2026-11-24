@echo off
title EcoRAEE Cloud - Ecosistema de Microservicios (FastAPI)
echo ========================================================
echo     INICIANDO ECOSISTEMA DE MICROSERVICIOS ECORAEE
echo ========================================================
echo.
echo Arrancando 4 microservicios en segundo plano:
echo  1. Trazabilidad & RAEE   -> Puerto 5001
echo  2. Logistica & Rutas     -> Puerto 5002
echo  3. Evidencias S3 & SNS   -> Puerto 5003
echo  4. Auditoria & Analytics -> Puerto 5004
echo.
echo  5. API Gateway Unificado -> Puerto 5000
echo.

start "EcoRAEE API Gateway (Puerto 5000)" cmd /k "python backend/run.py"
start "EcoRAEE Microservicios Orchestrator" cmd /k "python backend/microservices/run_microservices.py"

echo ========================================================
echo  Todos los servicios y Gateway estan ejecutandose!
echo  Gateway API:      http://localhost:5000/api/microservices
echo  Swagger UI Docs:  http://localhost:5000/docs
echo ========================================================
pause
