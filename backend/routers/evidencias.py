from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from typing import Optional
from services import s3_service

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

        s3_url, s3_key = s3_service.upload_file_to_s3(
            file_bytes=content,
            original_filename=file.filename or "evidencia.bin",
            prefix="evidencias"
        )

        return {
            "success": True,
            "message": "Archivo de evidencia cargado con éxito en Amazon S3",
            "data": {
                "url": s3_url,
                "key": s3_key,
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
        return {"success": False, "message": "No se pudo generar URL pre-firmada o se usa almacenamiento simulado"}
    return {"success": True, "url": url}
