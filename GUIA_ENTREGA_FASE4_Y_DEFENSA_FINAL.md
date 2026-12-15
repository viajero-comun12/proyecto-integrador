# Guía Integral: Avance IV y Defensa Final — EcoRAEE Cloud en AWS

Documento unificado para cubrir al **100% ("Se excede")** los criterios de:
- **Proyecto Integrador IV** (entrega martes 15 dic 2026 — Video máx. 10 min + Lucidchart + Evidencias AWS).
- **Proyecto Integrador Final** (entrega/defensa presencial miércoles 16 dic 2026 — 8 puntos sobre 8 criterios).

---

## 1. Arquitectura Final Híbrida (Microservicios + Serverless)

### Diagrama de Referencia (Mermaid)
```mermaid
flowchart LR
    User["Usuarios Web / Móvil (HTTPS)"] --> CF["Amazon CloudFront\n(CDN Edge + HTTPS)"]

    CF -->|"/* (SPA React)"| S3FE["Amazon S3\nFrontend Estático"]
    CF -->|"/api/* (Cache Disabled)"| ALB["Application Load Balancer\n(Multi-AZ :80)"]

    subgraph VPC["Amazon VPC (us-east-1 · Multi-AZ)"]
      subgraph ECS["Amazon ECS Cluster (AWS Fargate · Auto Scaling 1-2 Tasks)"]
        PY["ms-core-python :5001\nPython 3.11 / FastAPI\nCore RAEE, S3, SNS, Mesh"]
        GO["ms-dijkstra-go :5002\nGo 1.22\nRed Logística & Dijkstra"]
        ND["ms-centros-node :5003\nNode.js 20 / Express\nCentros & Capacidades"]
        JV["ms-auditoria-java :5004\nJava 17 / HikariCP\nAuditoría Inmutable IP/Zona"]
      end

      ALB -->|"Default /*"| PY
      ALB -->|"/api/red*"| GO
      ALB -->|"/api/centros*"| ND
      ALB -->|"/api/auditoria*"| JV

      PY <-->|"HTTP Mesh + Circuit Breaker"| GO
      PY <-->|"HTTP Mesh + Circuit Breaker"| ND
      PY <-->|"HTTP Mesh + Circuit Breaker"| JV

      PY <-->|"TLS :6379"| REDIS["Amazon ElastiCache\nRedis (Caché KPIs)"]
      PY & GO & ND & JV -->|"TCP :3306\nSG Restringido"| RDS["Amazon RDS\nMySQL 8.4 (29 Tablas)\n+ Snapshots"]
    end

    ECR["Amazon ECR\n(4 Repositorios Docker)"] -.->|"Image Pull"| ECS
    EC2["Amazon EC2 (Ubuntu AMI)\nHost CI/CD & Migración"] -.->|"docker push"| ECR

    PY -->|"Upload / Presigned URL"| S3EV["Amazon S3 Evidencias\n+ Versionado + Lifecycle\n(IA 30d / Glacier 90d)"]
    PY -->|"Publicar Alertas"| SNS["Amazon SNS\nEcoRAEE-Alertas-Eventos"]

    SNS -->|"Correo Electrónico"| MAIL["Operadores / Admin"]
    SNS -->|"Trigger Asíncrono"| LMB["AWS Lambda (Python 3.12)\necoraee-event-processor"]
    S3EV -->|"s3:ObjectCreated\n(prefijo evidencias/)"| LMB
    LMB -->|"Recibos JSON\naudit-lambda-logs/"| S3EV

    ECS & LMB -->|"Logs JSON Estructurados\n+ Métricas CPU/RAM"| CW["Amazon CloudWatch\nLogs Insights + Dashboard"]
    IAM["AWS IAM\nUsuarios, Grupos, Roles\nMínimo Privilegio"] -.-> ECS & LMB & EC2
    CT["AWS CloudTrail\nAuditoría de APIs AWS"] -.-> VPC
```

### Plano exacto para dibujar en Lucidchart (con íconos oficiales AWS Architecture 2024/2025)
Organiza tu lienzo en **5 zonas limpias de izquierda a derecha**:
1. **Borde / Usuarios (fuera de VPC):**
   - Ícono `Users` → flecha HTTPS (`443`) → Ícono `Amazon CloudFront` (`d3v52k713r50rc.cloudfront.net`).
   - De `CloudFront` salen **2 flechas**:
     - Comportamiento `Default (*)` → Ícono `Amazon S3` (*Bucket Frontend React/Vite*).
     - Comportamiento `/api/*` → Ícono `Elastic Load Balancing (ALB)` (*`ecoraee-cloud-alb`*).
2. **Caja Principal `AWS Cloud` → Caja `VPC (us-east-1)` con 2 Subredes (`us-east-1a`, `us-east-1b`):**
   - Dentro de la VPC coloca el ícono `Amazon ECS` + `AWS Fargate` conteniendo 4 cajas de contenedores con sus reglas del ALB:
     - `ms-core-python` (`:5001` — Regla Default `/*`)
     - `ms-dijkstra-go` (`:5002` — Regla `/api/red*`)
     - `ms-centros-node` (`:5003` — Regla `/api/centros*`)
     - `ms-auditoria-java` (`:5004` — Regla `/api/auditoria*`)
   - Dibuja flechas punteadas internas desde `ms-core-python` hacia los otros 3 microservicios etiquetadas **"HTTP Inter-Service Mesh + Circuit Breaker"**.
   - A la derecha dentro de la VPC (Capa de Datos protegida por Security Groups):
     - Ícono `Amazon ElastiCache for Redis` (`TLS :6379`) conectado a `ms-core-python`.
     - Ícono `Amazon RDS for MySQL` (`:3306 · 29 tablas + Automated Backups/Snapshots`) conectado a los 4 contenedores.
3. **Capa Desacoplada y Serverless (a la derecha, fuera de la VPC):**
   - Ícono `Amazon S3` (*`ecoraee-evidencias-bucket-ka1` — Versionado + Lifecycle 30d IA / 90d Glacier*).
   - Ícono `Amazon SNS` (*`EcoRAEE-Alertas-Eventos`*) → flecha a `Email` y flecha a `AWS Lambda`.
   - Ícono `AWS Lambda` (*`ecoraee-event-processor` Python 3.12*) recibiendo trigger de `SNS` y trigger `ObjectCreated` de `S3 Evidencias`, y escribiendo recibos JSON de vuelta en `S3` (`audit-lambda-logs/`).
4. **CI/CD y Registro de Contenedores (arriba o abajo):**
   - Ícono `Amazon EC2` (*Ubuntu 24/26 AMI — Build & Migration Host*) → `Amazon ECR` (*4 imágenes Docker*) → `Amazon ECS Fargate`.
5. **Banda Inferior Transversal (Seguridad, Gobierno y Observabilidad):**
   - Ícono `AWS IAM` (*Usuarios, Grupos, Policies + Roles de mínimo privilegio*).
   - Ícono `Amazon CloudWatch` (*Log Groups JSON `/ecs/*` y `/aws/lambda/*` + Dashboard + Alarmas*).
   - Ícono `AWS CloudTrail` (*Event History — auditoría de acciones AWS*).

---

## 2. Checklist de Ajustes en Consola AWS (para 8/8 puntos en Defensa Final)

Cada punto toma entre **2 y 5 minutos** en la consola de AWS y cubre un criterio exacto de la rúbrica:

### A. Almacenamiento, Respaldo y Costos (S3 + RDS) — *Criterios 2 y 5*
1. **Amazon S3 Lifecycle + Versionado** en `ecoraee-evidencias-bucket-ka1`:
   - Ve a **S3 → `ecoraee-evidencias-bucket-ka1` → Properties → Bucket Versioning → Enable**.
   - Ve a **Management → Lifecycle rules → Create lifecycle rule**:
     - Nombre: `EcoRAEE-Evidencias-Lifecycle`
     - Prefix: `evidencias/`
     - Transiciones: **30 días → Standard-IA**, **90 días → Glacier Instant Retrieval**.
     - Expirar versiones no actuales a los **180 días**.
     - *(Referencia JSON lista en [`aws/lambda/s3_lifecycle_policy.json`](./aws/lambda/s3_lifecycle_policy.json)).*
2. **Amazon RDS Respaldos y Recuperación**:
   - Ve a **RDS → Databases → `ecoraee-db` → Maintenance & backups**:
     - Verifica que **Automated backups** esté activo (ej. 7 días de retención).
     - Haz clic en **Take snapshot** y crea `ecoraee-db-backup-final` (te sirve de evidencia real de estrategia de recuperación ante desastres).

### B. Arquitectura Serverless (AWS Lambda) — *Criterio 6*
- Sigue los 4 pasos de [`aws/lambda/README_LAMBDA.md`](./aws/lambda/README_LAMBDA.md) (5 minutos) para crear `ecoraee-event-processor` con su rol de mínimo privilegio ([`aws/lambda/lambda_iam_policy.json`](./aws/lambda/lambda_iam_policy.json)) y los triggers de **SNS** y **S3 (`evidencias/`)**.

### C. Seguridad, IAM Mínimo Privilegio y CloudTrail — *Criterio 3*
1. Verifica que tengas creados en **IAM** los **Grupos y Usuarios** documentados en [`aws/iam/IAM_USER_GROUPS_GUIDE.md`](./aws/iam/IAM_USER_GROUPS_GUIDE.md) (Admin, Dev/Backend, Ops/Auditor ReadOnly) combinando **AWS Managed Policies** (ej. `ReadOnlyAccess`, `AmazonECS_FullAccess`, `CloudWatchLogsReadOnlyAccess`) y **Customer Managed Policies** (ej. `EcoRAEE-S3-Evidencias-Policy`, `EcoRAEE-SNS-Publish-Policy`, `EcoRAEE-Lambda-EventProcessor-LeastPrivilege`).
2. **AWS CloudTrail**: Ve a **CloudTrail → Event history** en `us-east-1`. AWS registra gratis los últimos 90 días de eventos de administración. En la defensa, filtra por `Event source = ecs.amazonaws.com` o `s3.amazonaws.com` o `lambda.amazonaws.com` para evidenciar quién modificó recursos y desde qué IP.

### D. Elasticidad (Auto Scaling) y Monitoreo (CloudWatch) — *Criterio 4*
1. **ECS Fargate Auto Scaling** (en `svc-ecoraee-python` y/o `svc-ecoraee-go`):
   - Ve a **ECS → `ecoraee-cluster` → `svc-ecoraee-python` → Update service → Service auto scaling**.
   - Activa **Use service auto scaling**:
     - Minimum tasks: `1` | Maximum tasks: `2`.
     - Política Target Tracking: **ECSServiceAverageCPUUtilization** = `70%` (Scale-out cooldown `60s`, Scale-in cooldown `120s`).
2. **Amazon CloudWatch Dashboard (`EcoRAEE-Cloud-Monitor`)**:
   - Ve a **CloudWatch → Dashboards → Create dashboard** → `EcoRAEE-Cloud-Monitor` y agrega 4 widgets rápidos:
     1. **ECS** (`CPUUtilization` y `MemoryUtilization` de `ecoraee-cluster`).
     2. **ApplicationELB** (`RequestCount`, `TargetResponseTime`, `HTTPCode_Target_5XX_Count`).
     3. **RDS** (`CPUUtilization`, `DatabaseConnections` de `ecoraee-db`).
     4. **Lambda** (`Invocations`, `Errors`, `Duration` de `ecoraee-event-processor`).
3. **CloudWatch Logs Insights (demo en vivo espectacular)**:
   - Ve a **CloudWatch → Logs Insights**, selecciona los 4 log groups `/ecs/td-ecoraee-*` y `/aws/lambda/ecoraee-event-processor` y ejecuta:
     ```sql
     fields @timestamp, service, method, path, status, latency_ms, client_ip, zone, geo_warning
     | filter ispresent(service)
     | sort @timestamp desc
     | limit 25
     ```
   - Esto mostrará en vivo los logs JSON estructurados de **Python, Go, Node.js, Java y Lambda** unificados en una sola tabla!

---

## 3. Análisis de Puntos Únicos de Fallo (SPOF) y Optimización de Costos (para Defensa)

### Puntos Únicos de Fallo (SPOF) y Estrategia de Mitigación
| Componente | ¿Cómo mitigamos fallos hoy? | Mejora para producción a gran escala |
| :--- | :--- | :--- |
| **Microservicios ECS Fargate** | Aislamiento por dominio + Circuit Breaker (si cae Go/Node/Java, el resto sigue operando) + ECS reemplaza automáticamente tareas caídas + Auto Scaling 1→2 tasks. | Mantener mínimo `desiredCount = 2` distribuidos en 2 AZs. |
| **Application Load Balancer** | Nativo Multi-AZ (`us-east-1a`, `us-east-1b`) con Health Checks periódicos. | Ya es altamente disponible por diseño. |
| **Amazon RDS MySQL** | Automated Backups + Snapshots manuales para recuperación ante desastres (RPO/RTO controlado). | Activar **RDS Multi-AZ** (instancia standby síncrona) en producción real (no activado en demo para mantener Free Tier). |
| **ElastiCache Redis** | Tolerancia a fallos en código ([`cache_service.py`](./backend/services/cache_service.py)): si Redis falla, el sistema cae limpiamente a consulta directa en RDS sin error 500. | Clúster con réplicas Multi-AZ (Replication Group). |
| **Amazon S3 + CloudFront** | Durabilidad nativa de 11 nueves (99.999999999%), Versionado y distribución Edge global. | Replicación entre regiones (CRR) hacia `us-west-2` para evidencias críticas. |

### Estrategia de Optimización de Rendimiento y Costos
- **Rendimiento:** CloudFront reduce latencia sirviendo el frontend desde ubicaciones Edge cercanas a Quito; ElastiCache Redis reduce carga en RDS cacheando KPIs del Dashboard (`HIT`/`MISS` visibles en el Monitor AWS); pool de conexiones HikariCP en Java y `mysql2` pool en Node.js.
- **Costos:** Rightsizing de Fargate (`0.25 vCPU / 512 MB` por microservicio), RDS `db.t3.micro` Free Tier, Lambda Serverless pago por uso (1M invocaciones gratis), S3 Lifecycle automático (Standard → Standard-IA a 30d → Glacier a 90d), y apagado controlado de EC2/ECS/RDS una vez concluida la defensa.

---

## 4. Guion Sugerido: Video Avance IV (máx. 10 min) y Defensa Presencial

| Bloque | Tiempo | Qué mostrar EN VIVO (sin solo capturas) |
| :--- | :---: | :--- |
| **1. Arquitectura Final (Lucidchart)** | 1:30 | Mostrar diagrama en Lucidchart explicando la evolución: monolito local → EC2 → Arquitectura Híbrida (CloudFront + S3 + ALB + 4 Microservicios ECS Fargate + Redis + RDS + SNS + Lambda). |
| **2. Demo Funcional en CloudFront** | 2:30 | Abrir `https://d3v52k713r50rc.cloudfront.net`: Dashboard (KPIs ODS + `PesoKg`), registrar/editar dispositivo (UUID), subir evidencia real a **S3**, calcular ruta **Dijkstra** (Go), generar alerta (**SNS → correo**) y exportar reporte **PDF/CSV**. |
| **3. Microservicios + Comunicación + Fallos** | 2:00 | Abrir botón **Monitor AWS**: mostrar RDS, ElastiCache (`HIT/MISS`), S3, SNS y los 4 microservicios en verde con latencia en `ms`. Hacer clic en **"Probar Mesh Inter-Servicios"** (`Python → Node → Go → Java` con Circuit Breaker). Mostrar en consola AWS **ECR** y **ECS Fargate**. |
| **4. Serverless (Lambda) + Desacoplamiento** | 1:15 | Mostrar `ecoraee-event-processor` en **AWS Lambda** con triggers **SNS + S3**, abrir los recibos JSON generados en `s3://ecoraee-evidencias-bucket-ka1/audit-lambda-logs/` y los logs en CloudWatch. |
| **5. Seguridad (IAM + CloudTrail) y Monitoreo** | 1:30 | Mostrar en **Auditoría** la trazabilidad con **IP real, operador y alerta Fuera de Zona**. En AWS: mostrar **IAM** (Usuarios, Grupos, Policies, Roles sin credenciales en código), **CloudWatch Dashboard + Logs Insights** (logs JSON unificados), **ECS Auto Scaling**, **S3 Lifecycle** y **CloudTrail**. |
| **6. Cierre y Aporte Individual** | 1:15 | Intervención breve de cada integrante (15–20 s c/u) explicando su aporte técnico y cómo controlan los costos al finalizar pruebas. |

---

## 5. Comandos para Desplegar Todo en AWS cuando terminen pruebas en local

```powershell
# 1. En PowerShell local: subir cambios a GitHub
git add .
git commit -m "Fase 4 y Final: CloudWatch JSON logs, Inter-service Mesh + Circuit Breaker, AWS Lambda y UIDE sin gradientes"
git push origin pythonversion
```

```bash
# 2. En EC2 por SSH: reconstruir y subir las 4 imágenes a Amazon ECR
set -e
cd ~/proyecto-integrador
git pull
ACCOUNT_ID=839670623818
REGION=us-east-1
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com

for pair in "ecoraee-ms-core-python:./backend" "ecoraee-ms-dijkstra-go:./services/ms-dijkstra-go" "ecoraee-ms-centros-node:./services/ms-centros-node" "ecoraee-ms-auditoria-java:./services/ms-auditoria-java"; do
  repo="${pair%%:*}"; dir="${pair##*:}"
  docker build -t $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$repo:latest $dir
  docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$repo:latest
  docker system prune -af
done
```

3. En consola AWS → **ECS → `ecoraee-cluster`**: forzar nuevo despliegue (`Force new deployment`) en los 4 servicios (primero `svc-ecoraee-python`).
4. Subir `frontend/dist/` a tu bucket S3 del frontend y crear invalidación `/*` en CloudFront (`E2VKEZJ5PCFU3X`).
