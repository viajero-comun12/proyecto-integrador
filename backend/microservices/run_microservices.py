"""
Orquestador Local de Microservicios - EcoRAEE Cloud
Permite levantar los 4 microservicios en puertos independientes para pruebas de arquitectura desacoplada:
  • Trazabilidad & RAEE Service:  http://localhost:5001/health
  • Logística & Rutas Service:     http://localhost:5002/health
  • Evidencias S3 & Alertas:       http://localhost:5003/health
  • Auditoría & Analytics:         http://localhost:5004/health
"""
import sys
import os
import time
import subprocess

SERVICES = [
    ("Trazabilidad & RAEE", "trazabilidad_service.py", 5001),
    ("Logística & Dijkstra", "logistica_service.py", 5002),
    ("Evidencias S3 & SNS", "evidencias_service.py", 5003),
    ("Auditoría & Analytics", "auditoria_service.py", 5004),
]

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    processes = []

    print("=" * 65)
    print("🌐 INICIANDO ECOSISTEMA DE MICROSERVICIOS ECORAEE CLOUD")
    print("=" * 65)

    try:
        for name, script, port in SERVICES:
            script_path = os.path.join(base_dir, script)
            print(f"📦 Arrancando [{name}] en http://localhost:{port}...")
            p = subprocess.Popen([sys.executable, script_path])
            processes.append((name, p, port))
            time.sleep(1)

        print("\n" + "=" * 65)
        print("✅ TODOS LOS MICROSERVICIOS ESTÁN ACTIVOS:")
        for name, _, port in processes:
            print(f"  • {name:<25} -> http://localhost:{port}/health")
        print("=" * 65)
        print("💡 Para API Gateway unificada y Frontend, use: http://localhost:5000/api")
        print("Presione Ctrl+C para detener todos los microservicios...")

        while True:
            time.sleep(1)

    except KeyboardInterrupt:
        print("\n🛑 Deteniendo microservicios...")
        for name, p, _ in processes:
            p.terminate()
        print("✅ Todos los microservicios fueron detenidos.")

if __name__ == "__main__":
    main()
