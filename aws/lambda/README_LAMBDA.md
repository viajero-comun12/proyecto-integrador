# Despliegue de AWS Lambda Serverless — `ecoraee-event-processor`

Esta función complementa los **4 microservicios en Amazon ECS Fargate** formando una **arquitectura híbrida (Microservicios + Serverless)** sin costo adicional en Free Tier (1 millón de invocaciones gratis/mes).

## 1. Crear el Rol IAM con Mínimo Privilegio (2 minutos)
1. Ir a **IAM → Policies → Create policy → JSON**.
2. Pegar el contenido de [`lambda_iam_policy.json`](./lambda_iam_policy.json).
3. Nombrar la política: `EcoRAEE-Lambda-EventProcessor-LeastPrivilege`.
4. Ir a **IAM → Roles → Create role**:
   - **Trusted entity**: `AWS service` → `Lambda`.
   - **Permissions**: seleccionar `EcoRAEE-Lambda-EventProcessor-LeastPrivilege`.
   - **Role name**: `EcoRAEE-Lambda-EventProcessor-Role`.

## 2. Crear la Función en AWS Lambda (2 minutos)
1. Ir a **AWS Lambda → Functions → Create function** (`us-east-1`).
2. Configuración:
   - **Option**: `Author from scratch`
   - **Function name**: `ecoraee-event-processor`
   - **Runtime**: `Python 3.12`
   - **Execution role**: `Use an existing role` → `EcoRAEE-Lambda-EventProcessor-Role`
3. En la pestaña **Code**, reemplazar `lambda_function.py` con el contenido de [`ecoraee_event_processor.py`](./ecoraee_event_processor.py) y clic en **Deploy**.
4. En **Configuration → Environment variables**, agregar:
   - `EVIDENCIAS_BUCKET` = `ecoraee-evidencias-bucket-ka1`
   - `AUDIT_PREFIX` = `audit-lambda-logs`

## 3. Conectar los Triggers (Comunicación Desacoplada Real)
### Trigger A — Amazon SNS (Alertas y Eventos RAEE)
1. En la página de la función Lambda → **Add trigger**.
2. Elegir **SNS** → seleccionar `EcoRAEE-Alertas-Eventos` → **Add**.
3. Ahora cada vez que crees o resuelvas una alerta en EcoRAEE Cloud, **SNS dispara tanto tu correo electrónico como esta función Lambda**, que clasifica severidad, registra JSON en CloudWatch y guarda un recibo auditable en `s3://ecoraee-evidencias-bucket-ka1/audit-lambda-logs/sns/`.

### Trigger B — Amazon S3 (Validación automática de Evidencias RAEE)
1. En la función Lambda → **Add trigger** → **S3**.
2. Bucket: `ecoraee-evidencias-bucket-ka1`.
3. Event types: `All object create events (s3:ObjectCreated:*)`.
4. **Prefix (MUY IMPORTANTE para evitar bucles)**: `evidencias/`.
5. Marcar la casilla de confirmación de recursividad y clic en **Add**.

## 4. Prueba en Vivo (para el video y la defensa)
1. En **Lambda → Test**, crear un evento de prueba vacío `{}` → clic en **Test**. Debe responder `statusCode: 200` con `"status": "OK"`.
2. Desde la web de EcoRAEE Cloud:
   - Sube una foto/PDF en **Evaluaciones Técnicas** → abre **CloudWatch → Log groups → `/aws/lambda/ecoraee-event-processor`** y muestra el evento `s3_evidence_validated` en tiempo real.
   - Crea o resuelve una **Alerta** → muestra en CloudWatch el evento `sns_event_processed` y el archivo JSON generado en S3 bajo `audit-lambda-logs/sns/`.
