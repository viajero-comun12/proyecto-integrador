import os
import json
import unicodedata
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, NoCredentialsError
from typing import Dict, Any, Optional
from datetime import datetime


def _clean_env(name: str, default: str = "") -> str:
    val = os.getenv(name, default)
    return val.strip().strip('"').strip("'") if val else default


def get_aws_region() -> str:
    return _clean_env("AWS_REGION", "us-east-1")


def get_sns_topic_arn() -> str:
    return _clean_env("AWS_SNS_TOPIC_ARN", "")


def _get_sns_client():
    cfg = Config(connect_timeout=5, read_timeout=10, retries={"max_attempts": 2})
    return boto3.client("sns", region_name=get_aws_region(), config=cfg)


def _sanitize_sns_subject(subject: str) -> str:
    """
    Amazon SNS exige que Subject sea ASCII imprimible (sin emojis ni tildes ni saltos de línea)
    y menor a 100 caracteres. De lo contrario lanza InvalidParameterException.
    """
    normalized = unicodedata.normalize("NFKD", subject or "Notificacion EcoRAEE Cloud")
    ascii_only = normalized.encode("ascii", "ignore").decode("ascii")
    cleaned = " ".join(ascii_only.split()).strip()
    if not cleaned:
        cleaned = "Notificacion EcoRAEE Cloud"
    return cleaned[:99]


def publish_raee_event(
    subject: str,
    message: str,
    event_type: str = "ESTADO_ACTUALIZADO",
    metadata: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Publica un evento del sistema EcoRAEE Cloud a un Topic de Amazon SNS.
    Si AWS_SNS_TOPIC_ARN está configurado y hay credenciales (o rol IAM en EC2),
    envía la notificación real por correo/SMS a los suscriptores confirmados.
    """
    topic_arn = get_sns_topic_arn()
    safe_subject = _sanitize_sns_subject(subject)

    event_payload = {
        "sistema": "EcoRAEE Cloud - UIDE",
        "evento": event_type,
        "asunto": subject,
        "mensaje": message,
        "timestamp": datetime.now().isoformat(),
        "metadata": metadata or {}
    }

    readable_body = (
        f"========================================\n"
        f"  EcoRAEE Cloud (UIDE) - Notificacion AWS SNS\n"
        f"========================================\n"
        f"Evento: {event_type}\n"
        f"Asunto: {subject}\n"
        f"Detalle: {message}\n"
        f"Fecha/Hora: {event_payload['timestamp']}\n"
        f"Datos: {json.dumps(metadata or {}, ensure_ascii=False)}\n"
    )

    if not topic_arn:
        msg = "AWS_SNS_TOPIC_ARN no está configurado en .env"
        print(f"📢 [Evento EcoRAEE Simulado / SNS]: {safe_subject} ({msg})")
        return {"published": False, "simulated": True, "error": msg, "event": event_payload}

    try:
        client = _get_sns_client()
        response = client.publish(
            TopicArn=topic_arn,
            Subject=safe_subject,
            Message=readable_body,
            MessageAttributes={
                "TipoEvento": {
                    "DataType": "String",
                    "StringValue": event_type
                }
            }
        )
        message_id = response.get("MessageId", "")
        print(f"📡 [Amazon SNS] Notificación enviada. MessageId: {message_id}")
        return {
            "published": True,
            "simulated": False,
            "message_id": message_id,
            "topic": topic_arn,
            "subject_sent": safe_subject,
            "error": None,
        }
    except NoCredentialsError:
        err = "Sin credenciales AWS o IAM Role sin asignar en EC2."
        print(f"⚠️ Error SNS: {err}")
        return {"published": False, "simulated": True, "error": err, "topic": topic_arn}
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "ClientError")
        msg = e.response.get("Error", {}).get("Message", str(e))
        err = f"{code}: {msg}"
        print(f"⚠️ Error publicando en Amazon SNS ({err}).")
        return {"published": False, "simulated": True, "error": err, "topic": topic_arn}
    except Exception as e:
        err = str(e)
        print(f"⚠️ Error publicando en Amazon SNS ({err}).")
        return {"published": False, "simulated": True, "error": err, "topic": topic_arn}


def check_sns_status() -> Dict[str, Any]:
    """Verifica en vivo el Topic de SNS y cuántas suscripciones están confirmadas vs pendientes."""
    topic_arn = get_sns_topic_arn()
    region = get_aws_region()
    if not topic_arn:
        return {
            "configured": False,
            "connected": False,
            "topic_arn": None,
            "region": region,
            "subscriptions_confirmed": 0,
            "subscriptions_pending": 0,
            "error": "AWS_SNS_TOPIC_ARN no configurado en /opt/ecoraee-backend/.env",
        }
    try:
        client = _get_sns_client()
        attrs = client.get_topic_attributes(TopicArn=topic_arn).get("Attributes", {})
        confirmed = int(attrs.get("SubscriptionsConfirmed", 0))
        pending = int(attrs.get("SubscriptionsPending", 0))
        return {
            "configured": True,
            "connected": True,
            "topic_arn": topic_arn,
            "region": region,
            "subscriptions_confirmed": confirmed,
            "subscriptions_pending": pending,
            "error": None if confirmed > 0 else "No hay suscripciones confirmadas aún (revisa el correo de confirmación de AWS SNS).",
        }
    except NoCredentialsError:
        return {
            "configured": True,
            "connected": False,
            "topic_arn": topic_arn,
            "region": region,
            "subscriptions_confirmed": 0,
            "subscriptions_pending": 0,
            "error": "Sin credenciales AWS / IAM Role no adjunto a EC2",
        }
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "ClientError")
        msg = e.response.get("Error", {}).get("Message", str(e))
        return {
            "configured": True,
            "connected": False,
            "topic_arn": topic_arn,
            "region": region,
            "subscriptions_confirmed": 0,
            "subscriptions_pending": 0,
            "error": f"{code}: {msg}",
        }
    except Exception as e:
        return {
            "configured": True,
            "connected": False,
            "topic_arn": topic_arn,
            "region": region,
            "subscriptions_confirmed": 0,
            "subscriptions_pending": 0,
            "error": str(e),
        }
