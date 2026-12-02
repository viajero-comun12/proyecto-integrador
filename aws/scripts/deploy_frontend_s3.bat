@echo off
title Despliegue de Frontend en Amazon S3 - EcoRAEE Cloud
echo ==============================================================================
echo    COMPILANDO Y PREPARANDO FRONTEND PARA AMAZON S3 (ECO-RAEE CLOUD)
echo ==============================================================================
echo.

set /p BUCKET_NAME="Ingrese el nombre de su Bucket S3 para el Frontend (ej. ecoraee-frontend-bucket): "

if "%BUCKET_NAME%"=="" (
    echo Error: El nombre del bucket no puede estar vacio.
    pause
    exit /b 1
)

echo.
echo 1. Compilando el frontend con Vite...
cd frontend
call npm run build
if %errorlevel% neq 0 (
    echo Error en la compilacion de React.
    cd ..
    pause
    exit /b 1
)
cd ..

echo.
echo 2. Carpeta de produccion generada en: frontend\dist\
echo.
echo 3. Para sincronizar los archivos con Amazon S3, ejecute el siguiente comando AWS CLI:
echo    aws s3 sync frontend/dist s3://%BUCKET_NAME% --delete
echo.
echo    O si ya tiene AWS CLI configurado, presione S para subirlo ahora mismo.
set /p SUBIR="Desea ejecutar 'aws s3 sync' ahora? (S/N): "

if /i "%SUBIR%"=="S" (
    echo Subiendo a Amazon S3...
    aws s3 sync frontend/dist s3://%BUCKET_NAME% --delete
    echo.
    echo Exito! El frontend esta publicado en:
    echo http://%BUCKET_NAME%.s3-website-us-east-1.amazonaws.com
) else (
    echo Puede subir manualmente la carpeta 'frontend\dist' desde la consola de AWS S3.
)

echo.
echo ==============================================================================
pause
