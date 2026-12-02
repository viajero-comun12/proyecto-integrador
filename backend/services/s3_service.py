import os
import uuid
import mimetypes
from urllib.parse import urlparse
from typing import Optional, Dict, Any
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, NoCredentialsError, BotoCoreError

UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))


def _clean_env(name: str, default: str = "") -> str:
    val = os.getenv(name, default)
    return val.strip().strip('"').strip("'") if val else default


def get_aws_region() -> str:
    return _clean_env("AWS_REGION", "us-east-1")


def get_s3_bucket() -> str:
    return _clean_env("AWS_S3_BUCKET_EVIDENCIAS", "ecoraee-evidencias-bucket")


def _get_s3_client():
    """Crea un cliente S3 usando IAM Role de EC2, variables de entorno o ~/.aws."""
    region = get_aws_region()
    cfg = Config(connect_timeout=5, read_timeout=10, retries={"max_attempts": 2})
    return boto3.client("s3", region_name=region, config=cfg)


def upload_file_to_s3(
    file_bytes: bytes,
    original_filename: str,
    prefix: str = "evidencias"
) -> Dict[str, Any]:
    """
    Sube un archivo al bucket S3 de evidencias de EcoRAEE.
    En Amazon EC2 usa automáticamente el IAM Role asignado a la instancia (o credenciales de entorno).
    Si falla S3 o no hay credenciales en local, guarda en uploads/ e informa claramente el motivo.
    """
    safe_name = original_filename.replace(" ", "_").replace("/", "_").replace("\\", "_")
    unique_key = f"{prefix}/{uuid.uuid4().hex[:12]}_{safe_name}"
    content_type, _ = mimetypes.guess_type(original_filename)
    if not content_type:
        content_type = "application/octet-stream"

    region = get_aws_region()
    bucket = get_s3_bucket()
    s3_error = None

    # Intento 1: Subida real a Amazon S3 (compatible con IAM Role de EC2 y Access Keys)
    try:
        client = _get_s3_client()
        client.put_object(
            Bucket=bucket,
            Key=unique_key,
            Body=file_bytes,
            ContentType=content_type
        )
        s3_url = f"https://{bucket}.s3.{region}.amazonaws.com/{unique_key}"
        presigned_url = get_s3_presigned_url(unique_key)
        print(f"✅ Archivo subido exitosamente a S3: {s3_url}")
        return {
            "url": s3_url,
            "key": unique_key,
            "storage": "s3",
            "bucket": bucket,
            "region": region,
            "presigned_url": presigned_url,
            "warning": None,
        }
    except NoCredentialsError:
        s3_error = "No se detectaron credenciales AWS ni IAM Role asignado a la instancia EC2."
        print(f"⚠️ {s3_error} Usando almacenamiento local de respaldo.")
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "ClientError")
        msg = e.response.get("Error", {}).get("Message", str(e))
        s3_error = f"AWS S3 rechazó la subida ({code}): {msg} [Bucket: {bucket}]"
        print(f"⚠️ {s3_error}")
    except (BotoCoreError, Exception) as e:
        s3_error = f"Error conectando con Amazon S3: {str(e)}"
        print(f"⚠️ {s3_error}")

    # Intento 2: Almacenamiento local de respaldo (con ruta real accesible en /uploads/)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    local_filename = f"{uuid.uuid4().hex[:12]}_{safe_name}"
    local_path = os.path.join(UPLOADS_DIR, local_filename)
    with open(local_path, "wb") as f:
        f.write(file_bytes)

    local_url = f"/uploads/{local_filename}"
    print(f"📁 Archivo guardado localmente en uploads/{local_filename}")
    return {
        "url": local_url,
        "key": local_filename,
        "storage": "local_fallback",
        "bucket": bucket,
        "region": region,
        "presigned_url": None,
        "warning": s3_error,
    }


def extract_key_from_s3_url(url_or_key: str) -> Optional[str]:
    if not url_or_key:
        return None
    if url_or_key.startswith("/uploads/"):
        return None
    if url_or_key.startswith("http://") or url_or_key.startswith("https://"):
        parsed = urlparse(url_or_key)
        if ".s3." in parsed.netloc or parsed.netloc.startswith("s3."):
            return parsed.path.lstrip("/")
        return None
    return url_or_key.lstrip("/")


def get_s3_presigned_url(object_key: str, expiration: int = 3600) -> Optional[str]:
    """Genera una URL pre-firmada temporal para ver/descargar un objeto privado de S3."""
    key = extract_key_from_s3_url(object_key)
    if not key:
        return None
    try:
        client = _get_s3_client()
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": get_s3_bucket(), "Key": key},
            ExpiresIn=expiration
        )
    except Exception as e:
        print(f"Error generando URL pre-firmada S3: {e}")
        return None


def check_s3_status() -> Dict[str, Any]:
    """Verifica en vivo si EC2 tiene acceso real al bucket de evidencias configurado."""
    bucket = get_s3_bucket()
    region = get_aws_region()
    try:
        client = _get_s3_client()
        client.head_bucket(Bucket=bucket)
        # Contar objetos en el prefijo evidencias/ (máx 100 para respuesta rápida)
        resp = client.list_objects_v2(Bucket=bucket, Prefix="evidencias/", MaxKeys=100)
        obj_count = resp.get("KeyCount", 0)
        return {
            "connected": True,
            "bucket": bucket,
            "region": region,
            "objects_count": obj_count,
            "error": None,
        }
    except NoCredentialsError:
        return {
            "connected": False,
            "bucket": bucket,
            "region": region,
            "objects_count": 0,
            "error": "Sin credenciales AWS / IAM Role no adjunto a EC2",
        }
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "ClientError")
        msg = e.response.get("Error", {}).get("Message", str(e))
        return {
            "connected": False,
            "bucket": bucket,
            "region": region,
            "objects_count": 0,
            "error": f"{code}: {msg}",
        }
    except Exception as e:
        return {
            "connected": False,
            "bucket": bucket,
            "region": region,
            "objects_count": 0,
            "error": str(e),
        }
