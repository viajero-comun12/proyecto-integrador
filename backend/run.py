import uvicorn
import os
import sys

if __name__ == "__main__":
    current_dir = os.path.dirname(os.path.abspath(__file__))
    if current_dir not in sys.path:
        sys.path.insert(0, current_dir)
        
    print("=======================================================")
    print("🚀 Servidor EcoRAEE Cloud FastAPI activo en: http://localhost:5000")
    print("📡 API Endpoints listos en http://localhost:5000/api/")
    print("📖 Documentación Swagger UI en http://localhost:5000/docs")
    print("=======================================================")
    
    # Run uvicorn on port 5000
    uvicorn.run("main:app", host="0.0.0.0", port=5000, reload=False, app_dir=current_dir)

