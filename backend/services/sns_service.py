import os
import json
import boto3
from typing import Dict, Any, Optional
from datetime import datetime

# Variables de entorno para AWS SNS
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")
AWS_SNS_TOPIC_ARN = os.getenv("AWS_SNS_TOPIC_ARN", "")

sns_client = None
try:
    sns_client = boto3.client("sns", region_name=AWS_REGION)
except Exception as e:
    print(f"ℹ️ Cliente AWS SNS no inicializado con credenciales: {e}")

def publish_raee_event(
    subject: str,
    message: str,
    event_type: str = "ESTADO_ACTUALIZADO",
    metadata: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Publica un evento del sistema EcoRAEE Cloud a un Topic de Amazon SNS.
    Si AWS_SNS_TOPIC_ARN está configurado y hay credenciales (o rol IAM en EC2),
    envía la notificación a suscriptores (email, SMS, lambda o colas SQS).
    """
    event_payload = {
        "sistema": "EcoRAEE Cloud",
        "evento": event_type,
        "asunto": subject,
        "mensaje": message,
        "timestamp": datetime.now().isoformat(),
        "metadata": metadata or {}
    }

    if sns_client and AWS_SNS_TOPIC_ARN:
        try:
            response = sns_client.publish(
                TopicArn=AWS_SNS_TOPIC_ARN,
                Subject=subject[:100],
                Message=json.dumps(event_payload, ensure_ascii=False, indent=2),
                MessageAttributes={
                    "TipoEvento": {
                        "DataType": "String",
                        "StringValue": event_type
                    }
                }
            )
            message_id = response.get("MessageId", "")
            print(f"📡 [Amazon SNS] Notificación enviada. MessageId: {message_id}")
            return {"published": True, "message_id": message_id, "topic": AWS_SNS_TOPIC_ARN}
        except Exception as e:
            print(f"⚠️ Error publicando en Amazon SNS ({e}). Simulando evento localmente.")

    # Registro de evento local
    print(f"📢 [Evento EcoRAEE Simulado / SNS]: {subject} -> {message}")
    return {"published": False, "simulated": True, "event": event_payload}
