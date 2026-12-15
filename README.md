# EcoRAEE Cloud — Plataforma de Trazabilidad y Gestión de RAEE
## Proyecto Integrador: Desarrollo Local (Parte II) — Backend Python & FastAPI

Bienvenido a la implementación de **EcoRAEE Cloud**, una solución integral diseñada para la gestión, custodia y trazabilidad de Residuos de Aparatos Eléctricos y Electrónicos (RAEE) conforme a la economía circular y la normativa ambiental vigente.

---

## 🎯 Objetivo de la Parte II
Construir una **versión funcional e integrada** de EcoRAEE Cloud ejecutándose **exclusivamente de manera local**, compuesta por:
1. **Frontend**: Desarrollado en **React** bajo la metodología de **Diseño Atómico** (`atomos`, `moleculas`, `organismos`, `plantillas`), `pages` y `services`.
2. **Backend**: API REST desarrollada en **Python y FastAPI** con Pydantic, validaciones estrictas de tipos, manejo de relaciones relacionales, transacciones y control de auditoría.
3. **Base de Datos Local**: Motor relacional **SQLite** (vía módulo nativo `sqlite3` de Python), implementando las **29 tablas y relaciones** del modelo EER aprobado, claves primarias, claves foráneas (`PRAGMA foreign_keys = ON;`), restricciones de unicidad e integridad referencial, y datos de prueba (*seeds*).

---

## 🏗️ Arquitectura del Sistema Local

```
┌────────────────────────────────────────────────────────┐
│                   EcoRAEE Cloud                        │
├────────────────────────────┬───────────────────────────┤
│ Frontend (React + Vite)    │ Backend (Python + FastAPI)│
│ • Puerto: 5173             │ • Puerto: 5000            │
│ • Tailwind CSS & Lucide    │ • FastAPI + Uvicorn       │
│ • Atomic Design System     │ • Documentación Swagger UI│
└─────────────┬──────────────┴─────────────┬─────────────┘
              │ HTTP REST / JSON           │
              ▼                            ▼
┌────────────────────────────────────────────────────────┐
│ Base de Datos Relacional Local (SQLite: ecoraee.db)    │
│ • 29 Tablas exactas del Modelo EER aprobado            │
│ • Integridad Referencial & Trazabilidad Histórica      │
│ • Registro Inmutable de Auditoría en cada operación    │
└────────────────────────────────────────────────────────┘
```

---

## 🗄️ Mapeo del Modelo EER a Tablas de la Base de Datos

El sistema implementa con absoluta fidelidad las 29 entidades identificadas en el modelo EER:

| # | Entidad EER | Tabla SQL | Propósito en la Trazabilidad |
|---|---|---|---|
| 1 | **Rol** | `Rol` | Roles de usuario (Administrador, Operador, Técnico, Gestor, Auditor) |
| 2 | **Organización** | `Organizacion` | Empresas generadoras, gestores y recicladores con RUC/NIT único |
| 3 | **Usuario** | `Usuario` | Credenciales, correo único y asignación organizacional |
| 4 | **Auditoría** | `Auditoria` | Registro inmutable de operaciones (INSERT, UPDATE, DELETE) |
| 5 | **Tipo de Centro** | `TipoCentro` | Clasificación (Acopio Primario, Planta de Tratamiento, etc.) |
| 6 | **Ubicación** | `Ubicacion` | Localización geográfica de centros e instalaciones |
| 7 | **Capacidad** | `Capacidad` | Capacidad máxima de almacenamiento en unidades/toneladas |
| 8 | **Destino** | `Destino` | Disposición final autorizada (Fundición, Refinación, Relleno) |
| 9 | **Centro** | `Centro` | Centros de acopio y plantas con capacidad y transferencias |
| 10 | **Nodo** | `Nodo` | Nodos de la red de transporte (Origen, Intermedio, Destino) |
| 11 | **Escenario de Red** | `EscenarioRed` | Escenarios de optimización logística y simulación |
| 12 | **Arista** | `Arista` | Conexiones de transporte con capacidad de flujo entre nodos |
| 13 | **Resultado de Flujo** | `ResultadoFlujo` | Cálculo de Flujo Máximo y Costo Mínimo Total de transporte |
| 14 | **Categoría** | `Categoria` | Categorías RAEE (TICs, Línea Blanca, Pequeños Aparatos, etc.) |
| 15 | **Marca** | `Marca` | Fabricante del equipo (Dell, HP, Lenovo, Samsung, Cisco, etc.) |
| 16 | **Condición** | `Condicion` | Estado funcional (Reúso, Reparable, Desensamble, Chatarra) |
| 17 | **Lote** | `Lote` | Lote de ingreso agrupado para custodia masiva |
| 18 | **Tratamiento** | `Tratamiento` | Proceso aplicado (Desensamble, Refurbish, Neutralización) |
| 19 | **Dispositivo** | `Dispositivo` | Aparato RAEE con número de serie único y relaciones |
| 20 | **Estado** | `Estado` | Historial cronológico de estados de trazabilidad |
| 21 | **Solicitud** | `Solicitud` | Petición de retiro creada por usuarios y atendida por centros |
| 22 | **Movimiento** | `Movimiento` | Eventos de logística asociados a la solicitud |
| 23 | **Recolección** | `Recoleccion` | Fecha programada, transportista, placa y dirección de recojo |
| 24 | **Recepción** | `Recepcion` | Confirmación fehaciente de ingreso del residuo al centro |
| 25 | **Evaluación Técnica** | `EvaluacionTecnica` | Dictamen técnico de revalorización y costo estimado |
| 26 | **Evidencia** | `Evidencia` | URLs a objetos AWS S3 (fotos de diagnóstico, actas, PDFs) |
| 27 | **Inventario** | `Inventario` | Asignación física a estantes y pasillos en almacén |
| 28 | **Alerta** | `Alerta` | Semáforo de capacidad máxima o materiales peligrosos |
| 29 | **Indicador** | `Indicador` | KPIs circulares (Tasa de recuperación, CO2 evitado, etc.) |

---

## 🐍 Estructura del Backend FastAPI (`backend/`)

```
backend/
├── main.py               # Aplicación FastAPI, CORS, health check y ciclo de vida
├── run.py                # Lanzador del servidor Uvicorn en puerto 5000
├── requirements.txt      # Dependencias (fastapi, uvicorn, pydantic, httpx)
├── ecoraee.db            # Base de datos SQLite persistente local
├── db/
│   ├── database.py       # Conexión SQLite nativa, init_db, helpers y auditoría
│   ├── schema.sql        # 29 tablas del modelo EER con restricciones y FKs
│   └── seeds.sql         # Datos iniciales realistas para pruebas
└── routers/
    ├── catalogos.py      # /api/catalogos (carga consolidada e individual)
    ├── dashboard.py      # /api/dashboard/stats (KPIs y distribuciones gráficas)
    ├── dispositivos.py   # /api/dispositivos (CRUD completo y línea de tiempo)
    ├── solicitudes.py    # /api/solicitudes (peticiones y recolección)
    ├── movimientos.py    # /api/movimientos (recolección y recepción en planta)
    ├── evaluaciones.py   # /api/evaluaciones (diagnósticos técnicos y evidencias S3)
    ├── centros.py        # /api/centros (centros de acopio y capacidades)
    ├── inventario.py     # /api/inventario (estantes, alertas e indicadores)
    ├── red_flujo.py      # /api/red (simulación de flujo máximo y costo mínimo)
    └── auditoria.py      # /api/auditoria (registro inmutable de transacciones)
```

---

## 🚀 Puesta en Marcha en Entorno Local

### Requisitos Previos
- **Python** 3.10+ (instalado: Python 3.13).
- **Node.js** v18+ y **npm** (para el frontend).

### Método 1: Un Solo Clic (Recomendado en Windows)
Haga doble clic sobre el archivo:
```cmd
start.bat
```
El script iniciará el backend FastAPI en el puerto `5000`, el frontend en el puerto `5173`, y abrirá el navegador en `http://localhost:5173`.
Además, la documentación interactiva Swagger UI estará disponible en:
👉 `http://localhost:5000/docs`

---

### Método 2: Ejecución Manual en Dos Terminales

**Terminal 1 — Backend FastAPI:**
```bash
python backend/run.py
```
El backend confirmará:
```
=======================================================
🚀 Servidor EcoRAEE Cloud FastAPI activo en: http://localhost:5000
📡 API Endpoints listos en http://localhost:5000/api/
📖 Documentación Swagger UI en http://localhost:5000/docs
=======================================================
```

**Terminal 2 — Frontend React:**
```bash
cd frontend
npm run dev
```
Abra en su navegador: `http://localhost:5173`

---

## 🧪 Verificación Automatizada de Integración
Para comprobar la persistencia, la conectividad, UUIDs, Dijkstra y todos los microservicios:
```bash
python test_fastapi.py
```
*(Verifica 17/17 operaciones de integración de extremo a extremo, Dijkstra y arquitectura con código 0).*

---

## 🌐 Ecosistema de Microservicios Desacoplados (Puertos 5001-5004)

Para cumplir con arquitecturas cloud empresariales desacopladas, el backend puede ejecutarse como un ecosistema de microservicios independientes:

1. **API Gateway Resiliente (Nginx)** (Puerto `5000`): Entrada única centralizada con aislamiento de fallos para el frontend.
2. **ms-core-python (Python / FastAPI)** (Puerto `5001`): Dispositivos, solicitudes, evaluaciones, evidencias S3, alertas SNS y dashboard con caché Redis.
3. **ms-dijkstra-go (Go 1.22)** (Puerto `5002`): Topología de red logística, escenarios, simulación de flujo y algoritmo Dijkstra.
4. **ms-centros-node (Node.js 20 / Express)** (Puerto `5003`): Centros de acopio, capacidades, destinos y ocupación.
5. **ms-auditoria-java (Java 17 + HikariCP)** (Puerto `5004`): Registro inmutable de auditoría y cumplimiento.
6. **redis-cache (Redis 7)** (Puerto `6379`): Caché en memoria (emulador local de Amazon ElastiCache).

Para arrancar el ecosistema completo en un solo clic:
```cmd
start_microservices.bat
```
O con Docker Compose:
```bash
docker compose up --build -d
```

---

## ☁️ Despliegue en Amazon Web Services (AWS) — Parte III

El proyecto está 100% preparado y optimizado para su despliegue en la nube de AWS conforme a los requerimientos de la Parte III:

- **Amazon S3 (Frontend)**: Alojamiento web estático de la compilación de React (`frontend/dist/`).
- **Amazon S3 (Evidencias)**: Almacenamiento seguro de informes y fotografías técnicas con CORS configurado.
- **Amazon EC2 (Backend)**: Servidor FastAPI en Ubuntu/Amazon Linux con servicio systemd y proxy Nginx opcional.
- **Amazon RDS (Base de Datos)**: Motores PostgreSQL o MySQL con migrador automatizado para las 29 tablas del modelo EER.
- **Amazon SNS (Mensajería & Alertas)**: Notificaciones por correo electrónico ante incidentes de materiales peligrosos y avances de trazabilidad.
- **AWS IAM**: Control de accesos con mínimo privilegio, roles sin credenciales en código (`EcoRAEE-EC2-Backend-Role`) y grupos de seguridad.

Consulte la **[Guía Maestra de Despliegue en AWS (Parte III)](./GUIA_DESPLIEGUE_AWS_PARTE_III.md)** para instrucciones paso a paso y el guion cronometrado para la grabación del video de 5 minutos.

