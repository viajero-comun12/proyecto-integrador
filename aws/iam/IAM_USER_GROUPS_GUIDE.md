# Guía de Identidades, Grupos y Roles IAM — EcoRAEE Cloud (Parte V)

Para cumplir con la **Parte 5 (Seguridad y administración de AWS)** y el **Principio de Mínimo Privilegio (PoLP)**, configure los siguientes usuarios, grupos, políticas y roles en la consola de AWS IAM:

---

## 1. Roles IAM para Servicios (Evitar Credenciales en Código)

### Rol: `EcoRAEE-EC2-Backend-Role`
- **Servicio que asume el rol**: EC2 (`ec2.amazonaws.com`)
- **Política de Confianza (Trust Policy)**: Usar el archivo [`aws/iam/ec2_role_trust_policy.json`](./ec2_role_trust_policy.json).
- **Políticas de Permisos Asociadas**:
  1. `EcoRAEE-S3-Evidencias-Policy`: Usar el archivo [`aws/iam/ec2_s3_evidencias_policy.json`](./ec2_s3_evidencias_policy.json). Permite a la instancia EC2 leer y subir archivos al bucket de evidencias sin necesidad de `AWS_ACCESS_KEY_ID`.
  2. `EcoRAEE-SNS-Publish-Policy`: Usar el archivo [`aws/iam/ec2_sns_publish_policy.json`](./ec2_sns_publish_policy.json). Permite a la instancia EC2 publicar eventos y alertas al Topic SNS.
  3. *(Opcional)* `AmazonSSMManagedInstanceCore`: Permite conectarse a la instancia EC2 mediante Session Manager sin necesidad de abrir el puerto SSH 22.

> **Importante**: Asigne este rol a su instancia EC2 desde la consola de AWS:  
> *Instancias EC2 -> Seleccionar Instancia -> Acciones -> Seguridad -> Modificar rol de IAM -> Seleccionar `EcoRAEE-EC2-Backend-Role`*.

---

## 2. Grupos de Usuarios IAM

| Grupo IAM | Propósito / Rol en el Proyecto | Políticas Recomendadas |
|---|---|---|
| **`EcoRAEE-Administradores`** | Gestión total de infraestructura cloud | `AdministratorAccess` (o `PowerUserAccess` en laboratorios) |
| **`EcoRAEE-DevOps-Cloud`** | Despliegue de frontend y backend | `AmazonEC2FullAccess`, `AmazonS3FullAccess`, `AmazonRDSFullAccess` |
| **`EcoRAEE-Auditores-Seguridad`** | Revisión de cumplimiento normativo y lectura | `SecurityAudit`, `ReadOnlyAccess`, `CloudWatchReadOnlyAccess` |

---

## 3. Usuarios IAM y Asignación de Roles

Cree los siguientes usuarios y asígnelos a sus grupos respectivos para evidenciar la organización de identidades del equipo:

1. **`carlos.mendoza`** (Líder / Arquitectura Cloud):
   - Grupo: `EcoRAEE-Administradores`
   - Acceso: Consola de AWS + MFA habilitado.
2. **`valeria.torres`** (Ingeniera DevOps / Backend):
   - Grupo: `EcoRAEE-DevOps-Cloud`
   - Responsable de EC2, RDS y SNS.
3. **`martin.paredes`** (Auditor de Calidad y Cumplimiento):
   - Grupo: `EcoRAEE-Auditores-Seguridad`
   - Responsable de verificar CloudTrail, logs de auditoría y políticas de menor privilegio.

---

## 4. Políticas de Seguridad en Buckets S3

### Bucket 1: Frontend (`Static Website Hosting`)
- **Bloqueo de Acceso Público**: Desmarcado (para permitir servir la web estática).
- **Bucket Policy**: Usar [`aws/iam/s3_frontend_bucket_policy.json`](./s3_frontend_bucket_policy.json), reemplazando el nombre del bucket.

### Bucket 2: Evidencias (`ecoraee-evidencias-bucket`)
- **Bloqueo de Acceso Público**: Activado (recomendado) o configurado para URLs pre-firmadas.
- **Configuración CORS**: Usar [`aws/iam/s3_evidencias_cors.json`](./s3_evidencias_cors.json) en la pestaña *Permisos -> Uso compartido de recursos entre orígenes (CORS)* para permitir peticiones desde el frontend.
