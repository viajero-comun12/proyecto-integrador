# ☁️ EcoRAEE Cloud (UIDE) — Arquitectura Final Enterprise y Guía de Despliegue en AWS

> **Stack Final:** Amazon CloudFront + Amazon S3 + Application Load Balancer (ALB) + Amazon ECS (o EC2 Docker) con **4 Microservicios Políglotas (Python, Go, Node.js, Java)** + Amazon ElastiCache (Redis) + Amazon RDS (MySQL) + Amazon SNS + AWS IAM.

---

## 1. Análisis de Factibilidad (CloudFront + ALB + ECS + ElastiCache + RDS)

**¿Es 100% factible implementar esta arquitectura en AWS?**
**SÍ.** Todo el código de este repositorio ya fue adaptado para operar con **cero cambios de código** bajo estos servicios:

| Servicio AWS | Rol en EcoRAEE Cloud | Factibilidad / Capa Gratuita | Tiempo de Despliegue |
|---|---|---|---|
| **Amazon CloudFront** | CDN global + **HTTPS automático** delante del Frontend S3 y del ALB Backend (evita errores Mixed Content HTTP/HTTPS) | 1 TB transferencia gratis/mes (Always Free) | ~5 min |
| **Application Load Balancer (ALB)** | Balanceo de carga L7, Health Checks automáticos y enrutamiento por rutas (`/api/red*`, `/api/centros*`, `/api/auditoria*`, `/*`) | 750 h/mes Free Tier (o ~\$0.022/h) | ~5 min |
| **Amazon ECS (Fargate) + ECR** | Ejecución serverless de los 4 contenedores independientes con auto-recuperación y aislamiento real de fallos | Pago por uso (~0.04 USD/h por tarea) | ~15-20 min |
| **Amazon ElastiCache (Redis)** | Caché en memoria delante de RDS para `Dashboard/Stats` y `Catálogos` (invalida automáticamente al crear/editar/eliminar) | `cache.t3.micro` / `cache.t4g.micro` (750 h/mes Free Tier) | ~6 min |
| **Amazon RDS (MySQL)** | Base de datos relacional central compartida por los 4 microservicios (29 tablas EER) | Ya desplegada y migrada (`ecoraee-db`) | Listo ✅ |
| **Amazon S3 + SNS + IAM** | Hosting estático, evidencias con URLs pre-firmadas, correos SNS y permisos de mínimo privilegio sin llaves en texto plano | Free Tier / Ya configurados | Listo ✅ |

> **Recomendación táctica para una presentación inmediata:**
> - **Camino A (Full Enterprise — ECS Fargate):** Sube las 4 imágenes a ECR, crea los 4 servicios en ECS Fargate detrás del ALB y pon CloudFront delante.
> - **Camino B (Express 15 min — Cero riesgo para mañana):** Usa **CloudFront + ALB + ElastiCache Redis + RDS**, apuntando el Target Group del ALB a tu instancia **EC2 con `docker compose up -d`** (puerto `5000` del Gateway o puertos `5001-5004` por reglas del ALB). Mantiene exactamente el mismo diagrama, tolerancia a fallos, caché Redis y HTTPS con CloudFront en una fracción del tiempo.

---

## 2. Diagrama de Arquitectura Final en AWS

```mermaid
flowchart TB
    User["👤 Usuario (Móvil / PC - Responsive UIDE)"]

    subgraph Edge["Borde Global & Seguridad"]
        CF["⚡ Amazon CloudFront (CDN + HTTPS)"]
    end

    subgraph Frontend["Almacenamiento Estático"]
        S3Front["🪣 Amazon S3 (Frontend React + Vite)"]
    end

    subgraph VPC["Amazon VPC (us-east-1)"]
        ALB["⚖️ Application Load Balancer (ALB - Capa 7)"]

        subgraph Compute["Amazon ECS Cluster (Fargate / EC2 Docker) — Aislamiento de Fallos"]
            Py["🐍 ms-core-python :5001\nPython 3.11 / FastAPI\nDispositivos, Solicitudes,\nEvaluaciones, S3, SNS, KPIs"]
            Go["🐹 ms-dijkstra-go :5002\nGo 1.22\nAlgoritmo Dijkstra,\nVista Segura y Flujo"]
            Node["🟢 ms-centros-node :5003\nNode.js 20 / Express\nCentros de Acopio\ny Capacidades"]
            Java["☕ ms-auditoria-java :5004\nJava 17 / HttpServer\nAuditoría Inmutable\ny Cumplimiento"]
        end

        subgraph DataLayer["Capa de Caché y Persistencia Privada"]
            Redis["🚀 Amazon ElastiCache (Redis :6379)\nCaché HIT/MISS + Auto-Invalidación"]
            RDS[("🗄️ Amazon RDS MySQL :3306\nBD Central (29 Tablas EER)")]
        end
    end

    subgraph CloudServices["Servicios Administrados AWS"]
        S3Ev["🪣 Amazon S3 (Evidencias RAEE)\nURLs Pre-Firmadas"]
        SNS["📢 Amazon SNS\nAlertas Ambientales por Correo"]
        IAM["🔐 AWS IAM Role\nMínimo Privilegio (sin Access Keys)"]
    end

    User -->|HTTPS| CF
    CF -->|"/* (App Web)"| S3Front
    CF -->|"/api/* (API HTTPS)"| ALB

    ALB -->|"Default /*"| Py
    ALB -->|"/api/red*"| Go
    ALB -->|"/api/centros*"| Node
    ALB -->|"/api/auditoria*"| Java

    Py <-->|"Cache-Aside (TTL)"| Redis
    Py --> RDS
    Go --> RDS
    Node --> RDS
    Java --> RDS

    Py -->|"put_object / presigned"| S3Ev
    Py -->|"publish (ASCII)"| SNS
    IAM -.->|"Credenciales temporales"| Py
```

---

## 3. Paso a Paso: Cómo Subir Todos los Cambios a AWS

### PASO 0: Subir el código limpio a GitHub (desde tu PC en PowerShell)

```powershell
# Quitar los antiguos archivos __pycache__ del seguimiento de git (si estaban)
git rm -r --cached --ignore-unmatch backend/__pycache__ backend/db/__pycache__ backend/routers/__pycache__ backend/services/__pycache__

# Confirmar que clave/ y .pem NO aparecen gracias al nuevo .gitignore
git status

# Guardar y subir todos los cambios (responsive, S3/SNS fixes, microservicios políglotas, ElastiCache)
git add .
git commit -m "Final architecture: responsive UI, polyglot Docker microservices (Python/Go/Node/Java), ElastiCache Redis, ECS/ALB/CloudFront ready"
git push
```

---

### PASO 1: Crear Amazon ElastiCache (Redis) delante de tu RDS

1. Ve a la consola de **Amazon ElastiCache** -> **Redis OSS caches** -> **Create Redis OSS cache**.
2. Configuración:
   - **Deployment option:** Design your own cache -> **Cluster cache**.
   - **Cluster mode:** Disabled (1 shard, 1 nodo para Free Tier).
   - **Name:** `ecoraee-redis-cache`.
   - **Node type:** `cache.t3.micro` o `cache.t4g.micro` (Capa gratuita).
   - **VPC:** La **misma VPC** donde están tu EC2/ECS y tu RDS.
   - **Security Group:** Crea `ecoraee-redis-sg` permitiendo entrada TCP puerto **`6379`** desde el Security Group de tu EC2/ECS (`ecoraee-backend-sg`).
3. Cuando esté *Available*, copia el **Primary endpoint** (ej. `ecoraee-redis-cache.xxxx.0001.use1.cache.amazonaws.com:6379`).
4. Tu variable `REDIS_URL` será:
   ```env
   REDIS_URL=redis://ecoraee-redis-cache.xxxx.0001.use1.cache.amazonaws.com:6379/0
   ```

---

### PASO 2 (Elige Camino A o Camino B para Cómputo + ALB)

#### 🔹 CAMINO A: Despliegue Full Enterprise en Amazon ECR + Amazon ECS (Fargate) + ALB

1. **Crear 4 repositorios en Amazon ECR** (`us-east-1`):
   - `ecoraee-ms-core-python`
   - `ecoraee-ms-dijkstra-go`
   - `ecoraee-ms-centros-node`
   - `ecoraee-ms-auditoria-java`
2. **Construir y subir las 4 imágenes a ECR** (desde tu PC o desde tu EC2 con Docker):
   ```bash
   ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
   REGION=us-east-1
   aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com

   docker build -t $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-core-python:latest ./backend
   docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-core-python:latest

   docker build -t $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-dijkstra-go:latest ./services/ms-dijkstra-go
   docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-dijkstra-go:latest

   docker build -t $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-centros-node:latest ./services/ms-centros-node
   docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-centros-node:latest

   docker build -t $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-auditoria-java:latest ./services/ms-auditoria-java
   docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/ecoraee-ms-auditoria-java:latest
   ```
3. **Crear el Application Load Balancer (ALB):**
   - Ve a **EC2** -> **Load Balancers** -> **Create Load Balancer** -> **Application Load Balancer**.
   - Nombre: `ecoraee-cloud-alb`, Scheme: **Internet-facing**, selecciona al menos 2 subnets públicas de tu VPC.
   - Security Group: permite puerto `80` (y `443` si usas certificado) desde `0.0.0.0/0`.
   - Crea 4 **Target Groups** (tipo `IP` para Fargate) siguiendo [`aws/ecs/alb-routing-rules.json`](./aws/ecs/alb-routing-rules.json):
     - `tg-ecoraee-core-python` (puerto `5001`, health check `/api/health`) — **Regla por defecto**
     - `tg-ecoraee-dijkstra-go` (puerto `5002`, health check `/health`) — **Regla Path `/api/red*`**
     - `tg-ecoraee-centros-node` (puerto `5003`, health check `/health`) — **Regla Path `/api/centros*`**
     - `tg-ecoraee-auditoria-java` (puerto `5004`, health check `/health`) — **Regla Path `/api/auditoria*`**
4. **Crear el Cluster ECS (`ecoraee-cluster`, AWS Fargate):**
   - Usa como referencia [`aws/ecs/ecoraee-task-definition.json`](./aws/ecs/ecoraee-task-definition.json) (o crea 1 Task Definition + 1 Service por cada microservicio para poder detener/escalar uno independientemente sin afectar a los otros 3!).
   - Asigna el **Task Role** `EcoRAEE-EC2-Backend-Role` a `ms-core-python` para acceso seguro a **S3** y **SNS**.

---

#### 🔹 CAMINO B (Express y Seguro para Mañana): ALB + EC2 con Docker Compose (5 Contenedores)

Si prefieres levantar todo en 10 minutos sobre tu EC2 actual manteniendo **ALB + CloudFront + ElastiCache + RDS + 4 lenguajes Docker**:

1. En tu EC2 (SSH):
   ```bash
   sudo apt-get update -y
   sudo apt-get install -y docker.io docker-compose-v2
   sudo usermod -aG docker $USER
   newgrp docker

   # Swap de 2GB recomendado para compilar Go/Java en t2.micro/t3.micro
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile

   cd ~/proyecto-integrador
   git pull

   # Detener el antiguo servicio systemd para liberar puerto 5000
   sudo systemctl stop ecoraee.service
   sudo systemctl disable ecoraee.service

   # Crear .env de Docker con tus endpoints reales de RDS, ElastiCache, S3 y SNS
   cp /opt/ecoraee-backend/.env .env
   nano .env
   ```
   *(Verifica que `.env` tenga `DATABASE_URL`, `AWS_S3_BUCKET_EVIDENCIAS`, `AWS_SNS_TOPIC_ARN`, y si creaste ElastiCache agrega `REDIS_URL=redis://<TU_ENDPOINT_ELASTICACHE>:6379/0`; si no, déjalo vacío y usará el contenedor `redis-cache` interno).*

2. **Permitir que los contenedores Docker lean el IAM Role de EC2 (IMDSv2):**
   En la consola de AWS -> **EC2** -> selecciona tu instancia -> **Actions** -> **Instance settings** -> **Modify instance metadata options** -> cambia **Metadata response hop limit** a **`2`** -> Guardar. *(Sin esto, `boto3` dentro de Docker en EC2 no alcanza el IAM Role).*

3. **Levantar toda la malla políglota en EC2:**
   ```bash
   docker compose up --build -d
   docker compose ps
   curl -s http://localhost:5000/api/health/diagnostics | python3 -m json.tool
   ```
4. **Conectar tu ALB al EC2:**
   - Crea el **Application Load Balancer (`ecoraee-cloud-alb`)** con Target Groups tipo **Instance** apuntando a tu EC2:
     - `/api/red*` -> puerto `5002` (Go)
     - `/api/centros*` -> puerto `5003` (Node.js)
     - `/api/auditoria*` -> puerto `5004` (Java)
     - Default `/*` -> puerto `5001` (Python) — o un único Target Group al puerto `5000` (API Gateway NGINX).
   - Asegúrate de que el Security Group de tu EC2 permita entrada en `5000-5004` desde el Security Group del ALB!

---

### PASO 3: Configurar Amazon CloudFront (CDN + HTTPS Unificado)

¡Aquí ocurre la magia que une Frontend S3 y Backend ALB bajo **un solo dominio HTTPS**!

1. Ve a **Amazon CloudFront** -> **Create distribution**.
2. **Origen 1 (Frontend S3):**
   - **Origin domain:** El endpoint Static Website de tu bucket S3 del frontend (`tu-bucket.s3-website-us-east-1.amazonaws.com`).
   - **Default root object:** `index.html`.
   - **Viewer protocol policy:** `Redirect HTTP to HTTPS`.
3. Una vez creada la distribución, entra a la pestaña **Origins** -> **Create origin**:
   - **Origin domain:** El **DNS Name** de tu **Application Load Balancer** (`ecoraee-cloud-alb-xxxx.us-east-1.elb.amazonaws.com`).
   - **Protocol:** `HTTP only` (puerto `80`).
4. Ve a la pestaña **Behaviors** -> **Create behavior**:
   - **Path pattern:** `/api/*`
   - **Origin:** Selecciona el origen de tu **ALB**.
   - **Allowed HTTP methods:** `GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE`.
   - **Cache policy:** `CachingDisabled` *(para que el API pase siempre al ALB/ElastiCache y no se cacheen POST/PUT en CloudFront)*.
   - **Origin request policy:** `AllViewer`.
5. **Compilar y subir el Frontend apuntando a CloudFront:**
   - Si usas el mismo dominio CloudFront para Frontend y `/api/*`, tu URL de API es simplemente:
     `https://<tu-distribucion>.cloudfront.net/api`
   - Puedes configurarla en el botón de estado del Navbar (**Monitor AWS**) o compilar el frontend con `VITE_API_URL=https://<tu-distribucion>.cloudfront.net/api` y subir `frontend/dist/` a tu bucket S3 del frontend.

---

### PASO 4: Verificar S3 Evidencias y SNS (Checklist Rápido)

1. **Bucket de Evidencias S3:**
   - Verifica que `AWS_S3_BUCKET_EVIDENCIAS` en `.env` coincida **exactamente** con el nombre del bucket en tu cuenta AWS.
   - Verifica que el IAM Role `EcoRAEE-EC2-Backend-Role` tenga `s3:PutObject`, `s3:GetObject`, `s3:ListBucket` sobre ese bucket (`arn:aws:s3:::TU_BUCKET` y `arn:aws:s3:::TU_BUCKET/*`).
2. **Amazon SNS (Alertas al correo):**
   - Verifica que `AWS_SNS_TOPIC_ARN` en `.env` sea el ARN exacto de tu Topic.
   - **Muy importante:** En la consola de **Amazon SNS -> Subscriptions**, tu correo debe aparecer en estado **`Confirmed`** (si dice *Pending confirmation*, busca el email de AWS en Spam y haz clic en *Confirm subscription*).
   - Verifica que el IAM Role tenga `sns:Publish` y `sns:GetTopicAttributes`.
3. **Verificación en 1 clic:**
   - Abre el **Monitor AWS en Vivo** en la barra superior de la web -> clic en **"Verificar RDS / S3 / SNS ahora"**.
   - Los 4 bloques (**Amazon RDS MySQL**, **Amazon ElastiCache Redis**, **Amazon S3**, **Amazon SNS**) y los **4 Microservicios Políglotas (Python, Go, Node.js, Java)** deben mostrar estado verde **Conectado / UP**.

---

## 4. Guion de Demostración en Vivo (Presentación)

1. **Responsive Móvil y PC:** Abre la URL de CloudFront desde tu celular y desde el proyector — demuestra el menú drawer deslizable UIDE.
2. **Monitor AWS en Vivo:** Abre el botón `RDS + EC2` en el Navbar y muestra los 4 microservicios (`Python`, `Go`, `Node.js`, `Java`), el host real de RDS, ElastiCache Redis (`HIT/MISS`), S3 y SNS en verde.
3. **Caché ElastiCache Redis:** Recarga el Dashboard dos veces y muestra cómo sube el contador de `HIT` en ElastiCache (sin golpear a RDS), y al registrar un nuevo Dispositivo RAEE la caché se invalida automáticamente y el conteo sube en RDS.
4. **Evidencias S3 + URL Pre-Firmada:** En *Evaluaciones Técnicas*, sube una foto/PDF, confirma el banner verde de S3 y presiona **Ver** para abrir el archivo desde S3 con URL firmada.
5. **Alerta en Vivo por Amazon SNS:** En *Inventario & Alertas*, crea una alerta crítica -> aparece el `MessageId` de SNS y llega el correo a tu bandeja.
6. **Aislamiento de Fallos Políglota (El momento estrella):**
   - Ejecuta `docker compose stop ms-auditoria-java` (o escala a `0` el servicio Java en ECS).
   - Muestra que **Auditoría (Java 17)** aparece en rojo `DOWN` con su banner aislado, mientras **Dispositivos (Python)**, **Algoritmo Dijkstra con Vista Segura (Go)** y **Centros (Node.js)** siguen funcionando al 100%.
   - Vuelve a levantar `docker compose start ms-auditoria-java` y demuestra la recuperación inmediata sin reiniciar la plataforma.
