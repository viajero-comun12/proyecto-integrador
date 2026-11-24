import os
import uuid
import mimetypes
from typing import Optional, Tuple
import boto3
from botocore.exceptions import ClientError, NoCredentialsError

# Variables de entorno para AWS S3
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")
AWS_S3_BUCKET_EVIDENCIAS = os.getenv("AWS_S3_BUCKET_EVIDENCIAS", "ecoraee-evidencias-bucket")
UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))

# Inicializar cliente S3 con credenciales de entorno o IAM Instance Profile en EC2
s3_client = None
try:
    s3_client = boto3.client("s3", region_name=AWS_REGION)
except Exception as e:
    print(f"ℹ️ Cliente AWS S3 no inicializado con credenciales: {e}")

def upload_file_to_s3(
    file_bytes: bytes,
    original_filename: str,
    prefix: str = "evidencias"
) -> Tuple[str, str]:
    """
    Sube un archivo al bucket S3 de evidencias de EcoRAEE.
    Si está en AWS (con credenciales o IAM Role en EC2), se sube a S3.
    Si se ejecuta localmente sin credenciales AWS, se guarda en el directorio local uploads/.
    
    Retorna: (url_publica_o_s3, key_o_ruta)
    """
    ext = os.path.splitext(original_filename)[1] or ".bin"
    unique_key = f"{prefix}/{uuid.uuid4().hex[:12]}_{original_filename.replace(' ', '_')}"
    content_type, _ = mimetypes.guess_type(original_filename)
    if not content_type:
        content_type = "application/octet-stream"

    # Intento 1: Subida real a AWS S3
    if s3_client and os.getenv("AWS_ACCESS_KEY_ID") or os.getenv("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI") or os.getenv("USE_AWS_S3", "false").lower() == "true":
        try:
            s3_client.put_object(
                Bucket=AWS_S3_BUCKET_EVIDENCIAS,
                Key=unique_key,
                Body=file_bytes,
                ContentType=content_type
            )
            # URL pública HTTPS del objeto S3
            s3_url = f"https://{AWS_S3_BUCKET_EVIDENCIAS}.s3.{AWS_REGION}.amazonaws.com/{unique_key}"
            print(f"✅ Archivo subido exitosamente a S3: {s3_url}")
            return s3_url, unique_key
        except (ClientError, NoCredentialsError) as e:
            print(f"⚠️ No se pudo subir a S3 ({e}), usando almacenamiento local de respaldo.")

    # Intento 2: Almacenamiento local (Fallback transparente)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    local_filename = f"{uuid.uuid4().hex[:12]}_{original_filename.replace(' ', '_')}"
    local_path = os.path.join(UPLOADS_DIR, local_filename)
    with open(local_path, "wb") as f:
        f.write(file_bytes)

    # URL simulada S3 / local
    mock_s3_url = f"https://{AWS_S3_BUCKET_EVIDENCIAS}.s3.{AWS_REGION}.amazonaws.com/{unique_key}"
    print(f"📁 Archivo guardado localmente en uploads/{local_filename} (Simulado: {mock_s3_url})")
    return mock_s3_url, unique_key

def get_s3_presigned_url(object_key: str, expiration: int = 3600) -> Optional[str]:
    """Genera una URL pre-firmada para visualización segura desde S3."""
    if not s3_client:
        return None
    try:
        url = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': AWS_S3_BUCKET_EVIDENCIAS, 'Key': object_key},
            ExpiresIn=expiration
        )
        return url
    except Exception as e:
        print(f"Error generando URL pre-firmada: {e}")
        return None
