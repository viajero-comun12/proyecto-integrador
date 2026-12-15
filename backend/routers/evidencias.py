from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from typing import Optional
from services import s3_service
from db import database as db

router = APIRouter(prefix="/evidencias", tags=["Evidencias AWS S3"])


@router.post("/upload")
async def upload_evidencia(
    file: UploadFile = File(...),
    tipo: Optional[str] = Form("Fotografía de Diagnóstico")
):
    """
    Sube un archivo de evidencia técnica al bucket de Amazon S3 (o localmente de respaldo).
    Soporta imágenes (JPG, PNG, WEBP), actas de entrega y reportes técnicos en PDF.
    """
    try:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail={"success": False, "message": "El archivo está vacío"})

        result = s3_service.upload_file_to_s3(
            file_bytes=content,
            original_filename=file.filename or "evidencia.bin",
            prefix="evidencias"
        )

        is_s3 = result["storage"] == "s3"
        msg = (
            f"Archivo subido correctamente a Amazon S3 (bucket: {result['bucket']})"
            if is_s3
            else f"Guardado en respaldo local del servidor (S3 no disponible: {result['warning']})"
        )

        # Registrar trazabilidad con IP, operador y zona en Auditoria
        destino_log = f"S3 ({result['bucket']})" if is_s3 else "almacenamiento local"
        db.log_audit(
            None,
            "Evidencia",
            "INSERT",
            f"Carga de archivo '{file.filename}' ({tipo}) en {destino_log} [{len(content)} bytes]"
        )

        return {
            "success": True,
            "message": msg,
            "data": {
                "url": result["url"],
                "key": result["key"],
                "storage": result["storage"],
                "bucket": result["bucket"],
                "presigned_url": result["presigned_url"],
                "warning": result["warning"],
                "filename": file.filename,
                "tipo": tipo,
                "size_bytes": len(content)
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": f"Error subiendo evidencia: {str(e)}"})


@router.get("/presigned")
def get_presigned_url(key: str):
    """Genera una URL pre-firmada segura con expiración para visualización directa en S3."""
    url = s3_service.get_s3_presigned_url(key)
    if not url:
        return {"success": False, "message": "No se pudo generar URL pre-firmada o el archivo es local"}
    return {"success": True, "url": url}
