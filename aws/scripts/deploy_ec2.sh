#!/bin/bash
# ==============================================================================
# Script de Despliegue Automatizado de EcoRAEE Cloud Backend en Amazon EC2
# Proyecto Integrador - Parte III: Despliegue en AWS
# Compatible con Ubuntu 22.04/24.04 LTS y Amazon Linux 2023
# ==============================================================================

set -e

echo "🚀 Iniciando instalación y configuración de EcoRAEE Cloud Backend en EC2..."

# 1. Actualizar repositorios e instalar paquetes base
if command -v apt-get &> /dev/null; then
    sudo apt-get update -y
    sudo apt-get install -y python3 python3-pip python3-venv git nginx libpq-dev
elif command -v dnf &> /dev/null; then
    sudo dnf update -y
    sudo dnf install -y python3 python3-pip git nginx postgresql-devel
fi

# 2. Directorio de la aplicación
APP_DIR="/opt/ecoraee-backend"
echo "📁 Configurando directorio de aplicación en: $APP_DIR"

if [ ! -d "$APP_DIR" ]; then
    sudo mkdir -p "$APP_DIR"
    sudo chown -R $USER:$USER "$APP_DIR"
    # Si se clona desde git o se copia el código actual
    cp -r backend/* "$APP_DIR/" 2>/dev/null || true
fi

cd "$APP_DIR"

# 3. Crear entorno virtual de Python
echo "🐍 Configurando entorno virtual Python..."
python3 -m venv venv
source venv/bin/activate

# 4. Instalar dependencias requeridas
echo "📦 Instalando dependencias de FastAPI, boto3, PostgreSQL y MySQL..."
pip install --upgrade pip
pip install -r requirements.txt

# 5. Crear archivo de variables de entorno .env si no existe
if [ ! -f "$APP_DIR/.env" ]; then
    cat <<EOF > "$APP_DIR/.env"
# Configuración EcoRAEE Cloud - AWS
PORT=5000
AWS_REGION=us-east-1
AWS_S3_BUCKET_EVIDENCIAS=ecoraee-evidencias-bucket
# Descomentar para conectar a Amazon RDS PostgreSQL:
# DATABASE_URL=postgresql://postgres:TuPasswordRDS@ecoraee-db.xxxxxx.us-east-1.rds.amazonaws.com:5432/ecoraee
# Descomentar para Amazon SNS:
# AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:EcoRAEE-Alertas-Eventos
EOF
    echo "⚙️ Archivo .env creado en $APP_DIR/.env"
fi

# 6. Configurar servicio systemd para ejecución 24/7
echo "⚙️ Configurando servicio systemd (ecoraee.service)..."
sudo bash -c "cat <<EOF > /etc/systemd/system/ecoraee.service
[Unit]
Description=EcoRAEE Cloud FastAPI Backend (AWS EC2)
After=network.target

[Service]
User=$USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$APP_DIR/.env
ExecStart=$APP_DIR/venv/bin/uvicorn main:app --host 0.0.0.0 --port 5000 --app-dir $APP_DIR
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF"

sudo systemctl daemon-reload
sudo systemctl enable ecoraee.service
sudo systemctl restart ecoraee.service

echo "=============================================================================="
echo "✅ Backend EcoRAEE Cloud activo y ejecutándose en Amazon EC2!"
echo "📡 Verifique el estado con: sudo systemctl status ecoraee"
echo "🌐 API Endpoint: http://$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo '<IP-PUBLICA-EC2>'):5000/api/health"
echo "📖 Swagger UI:  http://$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo '<IP-PUBLICA-EC2>'):5000/docs"
echo "=============================================================================="
