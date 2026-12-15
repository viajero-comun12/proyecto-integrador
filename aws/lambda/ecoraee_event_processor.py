"""
EcoRAEE Cloud — AWS Lambda Serverless Event Processor
=====================================================
Función sin servidor (Python 3.12) que complementa la arquitectura de 4 microservicios
en Amazon ECS Fargate, procesando de forma asíncrona y desacoplada:

1. Eventos de Amazon SNS (Topic: EcoRAEE-Alertas-Eventos)
   - Clasifica severidad de alertas/eventos RAEE (alta/resuelta/registro).
   - Emite logs estructurados en JSON hacia Amazon CloudWatch Logs.
   - Persiste un recibo auditable inmutable en Amazon S3 (prefijo audit-lambda-logs/sns/).

2. Eventos de Amazon S3 (ObjectCreated en ecoraee-evidencias-bucket-ka1)
   - Valida automáticamente cada evidencia fotográfica o certificado PDF subido.
   - Evita bucles ignorando objetos dentro de audit-lambda-logs/.
   - Registra trazabilidad de archivo (peso KB, extensión, bucket, eTag) en CloudWatch y S3.

3. Invocación directa / API Gateway / Prueba en Consola AWS
   - Responde diagnóstico JSON en vivo con conteo de eventos procesados en S3.

Variables de entorno requeridas en AWS Lambda (sin credenciales hardcodeadas):
  - EVIDENCIAS_BUCKET: ecoraee-evidencias-bucket-ka1
  - AUDIT_PREFIX:      audit-lambda-logs
"""

import json
import os
import urllib.parse
from datetime import datetime, timezone
import boto3

s3_client = boto3.client("s3")

EVIDENCIAS_BUCKET = os.getenv("EVIDENCIAS_BUCKET", "ecoraee-evidencias-bucket-ka1").strip()
AUDIT_PREFIX = os.getenv("AUDIT_PREFIX", "audit-lambda-logs").strip().strip("/")
ALLOWED_EVIDENCE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}


def _log_json(level: str, event_type: str, payload: dict):
    """Imprime una línea JSON estructurada optimizada para CloudWatch Logs Insights."""
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "level": level,
        "service": "lambda-ecoraee-event-processor",
        "runtime": "AWS Lambda (Python 3.12 Serverless)",
        "event_type": event_type,
        **payload,
    }
    print(json.dumps(entry, ensure_ascii=False))
    return entry


def _persist_audit_receipt(category: str, record_id: str, data: dict) -> str | None:
    """Guarda un comprobante JSON inmutable en S3 bajo audit-lambda-logs/<category>/YYYY/MM/DD/."""
    if not EVIDENCIAS_BUCKET:
        return None
    now = datetime.now(timezone.utc)
    safe_id = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in str(record_id))[:64]
    key = f"{AUDIT_PREFIX}/{category}/{now:%Y/%m/%d}/{now:%H%M%S}_{safe_id}.json"
    try:
        s3_client.put_object(
            Bucket=EVIDENCIAS_BUCKET,
            Key=key,
            Body=json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"),
            ContentType="application/json",
            ServerSideEncryption="AES256",
        )
        return f"s3://{EVIDENCIAS_BUCKET}/{key}"
    except Exception as exc:
        _log_json("WARN", "s3_audit_write_failed", {"key": key, "error": str(exc)})
        return None


def _classify_sns_severity(subject: str, message: str) -> str:
    text = f"{subject} {message}".lower()
    if "resuelta" in text or "solucionada" in text:
        return "RESOLVED"
    if any(k in text for k in ("crítica", "critica", "peligroso", "fuga", "fuera de zona", "emergencia", "alto")):
        return "CRITICAL"
    if any(k in text for k in ("alerta", "capacidad", "saturado", "warning")):
        return "HIGH"
    return "INFO"


def _handle_sns_record(record: dict) -> dict:
    sns = record.get("Sns", {})
    msg_id = sns.get("MessageId", "sns-msg")
    subject = sns.get("Subject") or "Evento EcoRAEE Cloud"
    message = sns.get("Message") or ""
    topic_arn = sns.get("TopicArn") or ""
    severity = _classify_sns_severity(subject, message)

    summary = {
        "message_id": msg_id,
        "topic_arn": topic_arn,
        "subject": subject,
        "severity": severity,
        "message_preview": message[:400],
        "processed_at": datetime.now(timezone.utc).isoformat(),
    }
    receipt_uri = _persist_audit_receipt("sns", msg_id, summary)
    summary["s3_receipt"] = receipt_uri
    _log_json("WARN" if severity == "CRITICAL" else "INFO", "sns_event_processed", summary)
    return summary


def _handle_s3_record(record: dict) -> dict | None:
    s3_info = record.get("s3", {})
    bucket = s3_info.get("bucket", {}).get("name", EVIDENCIAS_BUCKET)
    raw_key = s3_info.get("object", {}).get("key", "")
    key = urllib.parse.unquote_plus(raw_key)
    size_bytes = int(s3_info.get("object", {}).get("size") or 0)
    etag = s3_info.get("object", {}).get("eTag", "")

    # Prevenir bucle infinito ignorando nuestros propios recibos de auditoría
    if key.startswith(f"{AUDIT_PREFIX}/"):
        return None

    _, ext = os.path.splitext(key.lower())
    valid_format = ext in ALLOWED_EVIDENCE_EXTS
    size_kb = round(size_bytes / 1024.0, 2)

    summary = {
        "bucket": bucket,
        "object_key": key,
        "extension": ext or "desconocida",
        "valid_raee_evidence": valid_format,
        "size_bytes": size_bytes,
        "size_kb": size_kb,
        "etag": etag,
        "event_name": record.get("eventName", "ObjectCreated"),
        "processed_at": datetime.now(timezone.utc).isoformat(),
    }
    receipt_uri = _persist_audit_receipt("evidencias", etag or os.path.basename(key), summary)
    summary["s3_receipt"] = receipt_uri
    _log_json("INFO" if valid_format else "WARN", "s3_evidence_validated", summary)
    return summary


def lambda_handler(event, context):
    records = event.get("Records") if isinstance(event, dict) else None
    processed = []

    if isinstance(records, list) and records:
        for rec in records:
            source = rec.get("EventSource") or rec.get("eventSource") or ""
            if source == "aws:sns":
                processed.append(_handle_sns_record(rec))
            elif source == "aws:s3":
                res = _handle_s3_record(rec)
                if res is not None:
                    processed.append(res)

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
            "body": json.dumps(
                {
                    "success": True,
                    "service": "lambda-ecoraee-event-processor",
                    "processed_count": len(processed),
                    "items": processed,
                },
                ensure_ascii=False,
            ),
        }

    # Invocación directa / API Gateway / Test manual desde consola AWS
    receipts_count = 0
    s3_ok = False
    try:
        resp = s3_client.list_objects_v2(
            Bucket=EVIDENCIAS_BUCKET,
            Prefix=f"{AUDIT_PREFIX}/",
            MaxKeys=100,
        )
        receipts_count = resp.get("KeyCount", 0)
        s3_ok = True
    except Exception as exc:
        _log_json("WARN", "lambda_health_s3_check_failed", {"error": str(exc)})

    health = {
        "status": "OK",
        "service": "EcoRAEE Cloud Serverless Event Processor",
        "runtime": "AWS Lambda (Python 3.12)",
        "architecture": "Híbrida: ECS Fargate Microservicios + AWS Lambda Serverless",
        "bucket": EVIDENCIAS_BUCKET,
        "audit_prefix": f"{AUDIT_PREFIX}/",
        "s3_connected": s3_ok,
        "serverless_receipts_archived": receipts_count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _log_json("INFO", "lambda_direct_invocation", health)
    return {
        "statusCode": 200,
        "headers": {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        "body": json.dumps(health, ensure_ascii=False),
    }
