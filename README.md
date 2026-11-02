# EcoRAEE Cloud — Plataforma de Trazabilidad y Gestión de RAEE
## Proyecto Integrador: Desarrollo Local (Parte II)

Bienvenido a la implementación local de **EcoRAEE Cloud**, una solución integral diseñada para la gestión, custodia y trazabilidad de Residuos de Aparatos Eléctricos y Electrónicos (RAEE) conforme a la economía circular y la normativa ambiental vigente.

---

## 🎯 Objetivo de la Parte II
Construir una **primera versión funcional e integrada** de EcoRAEE Cloud ejecutándose **exclusivamente de manera local**, compuesta por:
1. **Frontend**: Desarrollado en **React** bajo la metodología de **Diseño Atómico** (`atomos`, `moleculas`, `organismos`, `plantillas`), `pages` y `services`.
2. **Backend**: API REST desarrollada en **Node.js y Express**, con validaciones, manejo de relaciones relacionales, transacciones y control de auditoría.
3. **Base de Datos Local**: Motor relacional **SQLite** (vía motor nativo `node:sqlite`), implementando las **29 tablas y relaciones** del modelo EER aprobado, claves primarias, claves foráneas, restricciones de unicidad e integridad referencial, y datos de prueba (*seeds*).

---

## 🏗️ Arquitectura del Sistema Local

```
┌────────────────────────────────────────────────────────┐
│                   EcoRAEE Cloud                        │
├────────────────────────────┬───────────────────────────┤
│ Frontend (React + Vite)    │ Backend (Express API)     │
│ • Puerto: 5173             │ • Puerto: 5000            │
│ • Tailwind CSS & Lucide    │ • Node.js + Express       │
│ • Atomic Design System     │ • PRAGMA foreign_keys=ON  │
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

## ⚛️ Estructura Atómica del Frontend (`frontend/src/`)

Siguiendo estrictamente las especificaciones del proyecto:

```
frontend/src/
├── components/
│   ├── atomos/             # Elementos indivisibles de la interfaz
│   │   ├── Button.jsx      # Botón con variantes semánticas y estados de carga
│   │   ├── Input.jsx       # Campo de texto/número con etiquetas y errores
│   │   ├── Select.jsx      # Selector desplegable con validación
│   │   ├── Badge.jsx       # Etiquetas visuales de estado y alertas
│   │   ├── Card.jsx        # Contenedor modular con header y acciones
│   │   └── Alert.jsx       # Banners de notificación y Spinner de carga
│   ├── moleculas/          # Combinación funcional de átomos
│   │   ├── StatCard.jsx    # Tarjeta de KPI con icono, métrica y tendencia
│   │   ├── SearchBar.jsx   # Barra de búsqueda con botón de limpieza
│   │   ├── StatusBadge.jsx # Badge inteligente según estado de trazabilidad
│   │   ├── Modal.jsx       # Ventana modal accesible con backdrop y teclado
│   │   └── ConfirmDialog.jsx # Cuadro de confirmación para borrado seguro
│   ├── organismos/         # Bloques complejos autónomos
│   │   ├── Navbar.jsx      # Barra superior con estado local y perfil
│   │   ├── Sidebar.jsx     # Menú lateral con iconos y contador de alertas
│   │   ├── DataTable.jsx   # Tabla de datos genérica con columnas dinámicas
│   │   ├── DeviceFormModal.jsx    # Formulario validado de alta/edición de RAEE
│   │   ├── DeviceDetailDrawer.jsx # Vista de trazabilidad histórica (Timeline)
│   │   ├── SolicitudFormModal.jsx # Formulario de recolección logística
│   │   └── EvaluacionFormModal.jsx# Diagnóstico técnico y evidencias S3
│   └── plantillas/         # Esquemas de disposición estructural
│       └── MainLayout.jsx  # Layout principal con navegación responsiva
├── pages/                  # Vistas completas de la aplicación
│   ├── DashboardPage.jsx   # Métricas globales, KPIs y distribución gráfica
│   ├── DispositivosPage.jsx# Catálogo RAEE con filtros y CRUD integral
│   ├── SolicitudesPage.jsx # Gestión de retiro, transporte y recepción
│   ├── EvaluacionesPage.jsx# Diagnósticos técnicos y actas de evidencia S3
│   ├── CentrosPage.jsx     # Centros de acopio, capacidad y destinos finales
│   ├── InventarioPage.jsx  # Posición física en estantería, alertas e indicadores
│   ├── RedFlujoPage.jsx    # Simulación de Flujo Máximo y Costo Mínimo
│   └── AuditoriaPage.jsx   # Registro inmutable de operaciones del sistema
└── services/               # Conexión entre Frontend y Backend REST
    ├── api.js              # Cliente HTTP unificado con manejo de errores
    ├── dispositivoService.js # Endpoints CRUD de dispositivos y trazabilidad
    ├── solicitudService.js   # Endpoints de solicitudes y movimientos
    ├── evaluacionService.js  # Endpoints de evaluaciones y evidencias
    ├── centroService.js      # Endpoints de centros, inventario y alertas
    └── catalogoService.js    # Carga consolidada de catálogos y KPIs
```

---

## 🚀 Puesta en Marcha en Entorno Local

### Requisitos Previos
- **Node.js** v18+ (recomendado v20 o v24).
- **npm** v9+.

### Método 1: Un Solo Clic (Recomendado en Windows)
Haga doble clic sobre el archivo:
```bash
start.bat
```
El script iniciará el backend en el puerto `5000`, el frontend en el puerto `5173` y abrirá automáticamente el navegador en `http://localhost:5173`.

---

### Método 2: Ejecución Manual en Terminales Separadas

**Terminal 1 — Backend:**
```bash
cd backend
npm run start
# O directamente: node server.js
```
El backend confirmará:
```
📦 Inicializando esquema de base de datos EcoRAEE Cloud...
✅ Esquema creado con éxito (29 tablas).
🌱 Cargando datos de prueba (seeds)...
🚀 Servidor EcoRAEE Cloud activo en: http://localhost:5000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```
Abra en su navegador: `http://localhost:5173`

---

## 🧪 Verificación Automatizada de Integración
Para comprobar la persistencia y la integridad de las 29 tablas sin abrir el navegador, ejecute:
```bash
npm run test:integration
```
El script ejecutará automáticamente pruebas de creación, trazabilidad histórica, diagnóstico técnico, inventariado, auditoría y limpieza en la base de datos local SQLite.

---

## 🎥 Guion para la Grabación del Video (Máximo 5 Minutos)

El video de evaluación debe demostrar la funcionalidad y contar con la participación de todos los integrantes. A continuación se propone la estructura recomendada:

| Minuto | Integrante / Rol | Contenido a Demostrar en Pantalla |
|---|---|---|
| **0:00 - 0:45** | **Integrante 1 (Arquitectura & Backend)** | • Presentación del equipo y objetivo de la Parte II.<br>• Mostrar el backend ejecutándose en Node.js/Express (puerto 5000).<br>• Demostrar la persistencia relacional en SQLite con las 29 tablas del modelo EER.<br>• Explicar brevemente la API REST y manejo de transacciones. |
| **0:45 - 2:00** | **Integrante 2 (Frontend & Dispositivos RAEE)** | • Presentar el frontend en React con **Diseño Atómico**.<br>• Mostrar el **Dashboard General** con KPIs y distribuciones.<br>• Ir a **Dispositivos RAEE**, registrar un nuevo equipo con formulario validado.<br>• Abrir la **Trazabilidad** y mostrar cómo el nuevo dispositivo refleja su historial de estados (`Estado`). |
| **2:00 - 3:15** | **Integrante 3 (Logística & Evaluaciones Técnicas)** | • Ir a **Solicitudes y Logística**: crear una solicitud de recolección con transportista y confirmar la recepción.<br>• Ir a **Evaluaciones Técnicas**: registrar un dictamen técnico con costo estimado y referenciar evidencias S3.<br>• Demostrar cómo se conectan las tablas `Solicitud`, `Movimiento`, `Recoleccion`, `EvaluacionTecnica` y `Evidencia`. |
| **3:15 - 4:15** | **Integrante 4 (Centros, Inventario & Red de Flujo)** | • Mostrar **Centros de Acopio** y su capacidad de almacenamiento.<br>• Ir a **Inventario & Alertas**: resolver una alerta de material peligroso y mostrar los indicadores de economía circular.<br>• Ir a **Red y Simulación de Flujo**: ejecutar el algoritmo de simulación y mostrar el cálculo de Flujo Máximo y Costo Mínimo Total. |
| **4:15 - 5:00** | **Conclusión Conjunta** | • Mostrar la pestaña de **Auditoría**: evidenciar cómo todas las acciones realizadas durante la demo quedaron registradas en la tabla `Auditoria`.<br>• Resaltar que el sistema funciona **100% de manera local** y que está listo para la migración a AWS en la Parte III. |

