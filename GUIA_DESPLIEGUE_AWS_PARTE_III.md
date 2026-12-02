# Guía Maestra de Despliegue en AWS y Guion para Video — EcoRAEE Cloud (Parte III)

Esta guía detalla los pasos exactos para desplegar la solución completa de **EcoRAEE Cloud** en los servicios de **Amazon Web Services (AWS)** y estructurar la grabación del video de evaluación de 5 minutos cumpliendo con todos los criterios de la rúbrica.

---

## 🗺️ Mapa de la Arquitectura en AWS

```
                           [ USUARIOS / CLIENTES EN INTERNET ]
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
        ┌─────────────────────────┐                   ┌─────────────────────────┐
        │  Amazon S3 (Frontend)   │                   │ Amazon S3 (Evidencias)  │
        │ • Static Website Hosting│                   │ • Fotos de RAEE & PDFs  │
        │ • Bucket Policy Pública │                   │ • CORS habilitado       │
        └───────────┬─────────────┘                   └───────────▲─────────────┘
                    │                                             │
                    │ HTTP REST (Puerto 5000 / 80)                │ Boto3 SDK
                    ▼                                             │ (Put/Get Object)
        ┌─────────────────────────────────────────────────────────┴─────────────┐
        │                        Amazon EC2 (Backend)                           │
        │ • Instancia Ubuntu / Amazon Linux (t2.micro / t3.micro)               │
        │ • FastAPI + Uvicorn (Systemd service: ecoraee.service)                │
        │ • Security Group: Inbound 5000, 80, 22                                │
        │ • IAM Role: EcoRAEE-EC2-Backend-Role (Mínimo Privilegio)              │
        └───────────────┬─────────────────────────────────────────┬─────────────┘
                        │                                         │
        SQL (Puerto 5432 / 3306)│                                 │ Boto3 SNS Publish
                        ▼                                         ▼
        ┌───────────────────────────────┐         ┌───────────────────────────────┐
        │   Amazon RDS (Base de Datos)  │         │   Amazon SNS (Mensajería)     │
        │ • Motor PostgreSQL o MySQL    │         │ • Topic EcoRAEE-Alertas-Eventos
        │ • 29 Tablas del Modelo EER    │         │ • Suscripción Email / SMS     │
        │ • Security Group privado      │         │ • Notificaciones en tiempo    │
        └───────────────────────────────┘         │   real de alertas y estados   │
                                                  └───────────────────────────────┘
```

---

## 📋 PARTE 1: Despliegue del Frontend y Almacenamiento en Amazon S3

### 1.1 Bucket 1: Alojamiento del Frontend (Static Website Hosting)
1. Ingrese a la consola de **Amazon S3** -> **Crear bucket**.
2. **Nombre del bucket**: `ecoraee-frontend-xxxx` (debe ser único a nivel global).
3. **Bloqueo de acceso público**: Desmarque la casilla *"Bloquear todo el acceso público"* y confirme el aviso.
4. Haga clic en **Crear bucket**.
5. Ingrese al bucket recién creado:
   - Vaya a la pestaña **Propiedades (Properties)** -> Desplácese al final hasta **Alojamiento de sitios web estáticos (Static website hosting)**.
   - Haga clic en **Editar** -> Seleccione **Habilitar**.
   - **Documento de índice**: `index.html`.
   - **Documento de error**: `index.html`.
   - Guarde los cambios y copie el **Punto de enlace (Endpoint)** del sitio web estático.
6. Vaya a la pestaña **Permisos (Permissions)** -> **Política de bucket (Bucket policy)** -> **Editar**:
   - Pegue el contenido de [`aws/iam/s3_frontend_bucket_policy.json`](./aws/iam/s3_frontend_bucket_policy.json), reemplazando `NOMBRE_DE_TU_BUCKET_FRONTEND` con el nombre real de su bucket.
7. Suba los archivos de producción:
   - En su máquina local, abra una terminal y compile el frontend:
     ```bash
     cd frontend
     npm run build
     ```
   - Suba el contenido de la carpeta `frontend/dist` a la raíz de su bucket S3 (usando el script [`aws/scripts/deploy_frontend_s3.bat`](./aws/scripts/deploy_frontend_s3.bat) o arrastrando los archivos en la consola S3).

### 1.2 Bucket 2: Almacenamiento de Evidencias Técnicas (`ecoraee-evidencias-bucket`)
1. En Amazon S3, haga clic en **Crear bucket**.
2. **Nombre del bucket**: `ecoraee-evidencias-bucket` (o agréguele un sufijo único como `ecoraee-evidencias-equipoX`).
3. Mantenga habilitado el bloqueo público si usará URLs pre-firmadas o roles IAM.
4. En la pestaña **Permisos** -> desplácese a **Uso compartido de recursos entre orígenes (CORS)** -> **Editar**:
   - Pegue el contenido de [`aws/iam/s3_evidencias_cors.json`](./aws/iam/s3_evidencias_cors.json) y guarde los cambios.

---

## 🖥️ PARTE 2: Despliegue del Backend en Amazon EC2

1. En la consola de **Amazon EC2**, haga clic en **Lanzar instancias (Launch instances)**.
2. Configuración:
   - **Nombre**: `EcoRAEE-Backend-Server`.
   - **AMI**: Ubuntu 22.04 LTS o Amazon Linux 2023.
   - **Tipo de instancia**: `t2.micro` o `t3.micro` (Apto para capa gratuita o AWS Academy).
   - **Par de claves (Key pair)**: Seleccione o cree un par de claves (ej. `ecoraee-key.pem`).
3. **Grupo de Seguridad (Security Group)**:
   - Crear un nuevo Security Group `ecoraee-backend-sg` con las siguientes reglas de entrada (Inbound Rules):
     - **SSH**: Puerto `22`, Origen: `Mi IP` (o `0.0.0.0/0` en laboratorios).
     - **Custom TCP**: Puerto `5000`, Origen: `0.0.0.0/0` (Para la API FastAPI).
     - **HTTP**: Puerto `80`, Origen: `0.0.0.0/0`.
4. En **Detalles avanzados** -> **Perfil de instancia de IAM**:
   - Seleccione el rol `EcoRAEE-EC2-Backend-Role` creado en la Parte 5.
5. Haga clic en **Lanzar instancia**.
6. Una vez activa, conéctese por SSH a la instancia:
   ```bash
   ssh -i ecoraee-key.pem ubuntu@<IP-PUBLICA-EC2>
   ```
7. Clone o copie el proyecto y ejecute el script de instalación automatizado:
   ```bash
   chmod +x aws/scripts/deploy_ec2.sh
   ./aws/scripts/deploy_ec2.sh
   ```
8. Verifique que el servicio esté corriendo:
   ```bash
   sudo systemctl status ecoraee.service
   ```
   Compruebe en su navegador: `http://<IP-PUBLICA-EC2>:5000/api/health` y `http://<IP-PUBLICA-EC2>:5000/docs`.

---

## 🗄️ PARTE 3: Base de Datos Relacional en Amazon RDS

1. Ingrese a la consola de **Amazon RDS** -> **Crear base de datos (Create database)**.
2. Configuración:
   - **Creación**: Creación estándar.
   - **Motor**: **PostgreSQL** (v15 o v16) o **MySQL** (v8.0).
   - **Plantilla**: Capa gratuita (Free Tier).
   - **Identificador de BD**: `ecoraee-db`.
   - **Usuario maestro**: `postgres` (o `admin`).
   - **Contraseña maestra**: Cree una contraseña segura (ej. `EcoRAEE2026Cloud!`).
   - **Clase de instancia**: `db.t3.micro` o `db.t4g.micro`.
3. **Conectividad**:
   - **VPC**: La misma VPC de su instancia EC2.
   - **Acceso público**: Sí (temporalmente para migración) o No (si migra desde la propia instancia EC2).
   - **Grupo de seguridad de VPC**: Cree o asigne `ecoraee-rds-sg` permitiendo entrada en el puerto `5432` (PostgreSQL) o `3306` (MySQL) proveniente del Security Group de EC2 (`ecoraee-backend-sg`).
4. **Configuración adicional**:
   - Nombre de la base de datos inicial: `ecoraee`.
5. Haga clic en **Crear base de datos**.
6. **Migración de Datos desde Local hacia RDS**:
   - Una vez que la base de datos esté en estado *Disponible*, copie el endpoint de RDS.
   - Primero cree las tablas ejecutando el script DDL correspondiente:
     - Para PostgreSQL: [`aws/rds/schema_rds_postgres.sql`](./aws/rds/schema_rds_postgres.sql).
     - Para MySQL: [`aws/rds/schema_rds_mysql.sql`](./aws/rds/schema_rds_mysql.sql).
   - Luego, ejecute el migrador automatizado de datos desde su terminal local:
     ```bash
     python aws/rds/migrate_to_rds.py --url postgresql://postgres:TuPassword@ecoraee-db.cxxxx.us-east-1.rds.amazonaws.com:5432/ecoraee
     ```
   - El script poblará automáticamente las **29 tablas** respetando la integridad referencial.

   
7. Configure la variable `DATABASE_URL` en el archivo `/opt/ecoraee-backend/.env` de su servidor EC2 y reinicie el servicio:
   ```bash
   sudo systemctl restart ecoraee.service
   ```

---

## 📢 PARTE 4: Amazon SNS (Servicio Opcional de Notificaciones)

1. Siga los pasos detallados en [`aws/sns/create_sns_topic.md`](./aws/sns/create_sns_topic.md).
2. Cree el Topic `EcoRAEE-Alertas-Eventos` y suscriba su correo personal.
3. Configure la variable `AWS_SNS_TOPIC_ARN` en el archivo `.env` de su EC2.
4. Cada vez que registre un nuevo residuo RAEE, cambie su estado de trazabilidad o cree una alerta de batería dañada, AWS enviará una notificación instantánea a su bandeja de correo.

---

## 🔒 PARTE 5: Seguridad y Administración IAM

1. Siga las instrucciones del archivo [`aws/iam/IAM_USER_GROUPS_GUIDE.md`](./aws/iam/IAM_USER_GROUPS_GUIDE.md).
2. Demuestre en la consola de IAM:
   - Usuarios creados según roles del equipo.
   - Grupos `EcoRAEE-Administradores`, `EcoRAEE-DevOps-Cloud` y `EcoRAEE-Auditores-Seguridad`.
   - Rol IAM `EcoRAEE-EC2-Backend-Role` asociado a la instancia EC2 para que el código Python use `boto3` sin guardar credenciales en archivos planos.

---

## 🎥 Guion para la Grabación del Video de 5 Minutos (Parte III)

| Minuto | Integrante | Qué Demostrar en Pantalla |
|---|---|---|
| **0:00 - 1:00** | **Integrante 1 (Arquitectura Global & Frontend en S3)** | • Presentación del equipo y mostrar el diagrama de arquitectura AWS.<br>• Abrir el navegador en la URL pública del Bucket S3 (Static Website Hosting).<br>• Mostrar cómo carga la aplicación desde S3 y navegar por el Dashboard.<br>• Mostrar el modal de conexión y verificar que se comunica con la IP pública de EC2. |
| **1:00 - 2:00** | **Integrante 2 (Backend en Amazon EC2 & Swagger UI)** | • Mostrar en la consola de AWS la instancia EC2 activa y su Security Group (puertos 5000, 80, 22).<br>• Conectarse a la terminal SSH de EC2 y mostrar `sudo systemctl status ecoraee.service`.<br>• Abrir en el navegador la documentación interactiva Swagger UI: `http://<IP-EC2>:5000/docs`.<br>• Demostrar que el endpoint `/api/health` reporta el proveedor AWS, cómputo EC2 y almacenamiento S3. |
| **2:00 - 3:00** | **Integrante 3 (Base de Datos Amazon RDS & Persistencia)** | • Mostrar en la consola de AWS la base de datos Amazon RDS (PostgreSQL/MySQL) activa y su VPC/Security Group privado.<br>• Realizar en la aplicación web el registro de un nuevo dispositivo RAEE.<br>• Mostrar cómo el nuevo dispositivo se almacena de inmediato en RDS y avanza en la línea de tiempo histórica (`Estado`).<br>• Explicar brevemente la migración ejecutada con `migrate_to_rds.py` para las 29 tablas del modelo EER. |
| **3:00 - 4:00** | **Integrante 4 (Evidencias en S3 & Amazon SNS)** | • En la aplicación, ir a **Evaluaciones Técnicas** -> Registrar evaluación y hacer clic en **Subir Archivo a S3**.<br>• Mostrar que el archivo se sube al bucket `ecoraee-evidencias-bucket` y genera su URL HTTPS en S3.<br>• Ir a **Inventario & Alertas** -> Generar una alerta crítica de "Material Peligroso" (batería hinchada).<br>• Mostrar en pantalla el Topic de **Amazon SNS** y la bandeja de entrada del correo recibiendo la notificación automática de AWS. |
| **4:00 - 5:00** | **Cierre Conjunto (Seguridad IAM & Conclusiones)** | • Mostrar la consola de **IAM**: usuarios, grupos del equipo y el rol `EcoRAEE-EC2-Backend-Role` asignado a EC2 aplicando el principio de mínimo privilegio.<br>• Mostrar en la aplicación la pestaña de **Auditoría**: evidenciar que cada operación realizada en vivo quedó registrada.<br>• Concluir resaltando cómo la solución migró de un entorno local a una infraestructura cloud escalable, segura y desacoplada en AWS. |
