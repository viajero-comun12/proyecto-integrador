-- ==============================================================================
-- EcoRAEE Cloud - Esquema DDL para Amazon RDS PostgreSQL
-- Implementa las 29 tablas y relaciones del modelo EER aprobado
-- ==============================================================================

-- 1. Rol
CREATE TABLE IF NOT EXISTS Rol (
    IDRol SERIAL PRIMARY KEY,
    NombreRol VARCHAR(50) NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 2. Organizacion
CREATE TABLE IF NOT EXISTS Organizacion (
    IDOrganizacion SERIAL PRIMARY KEY,
    NombreEmpresa VARCHAR(150) NOT NULL,
    RUC_NIT VARCHAR(50) NOT NULL UNIQUE,
    Direccion VARCHAR(255),
    Telefono VARCHAR(50)
);

-- 3. Usuario
CREATE TABLE IF NOT EXISTS Usuario (
    IDUsuario SERIAL PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL,
    Correo VARCHAR(120) NOT NULL UNIQUE,
    Contrasena VARCHAR(255) NOT NULL,
    IDRol INT NOT NULL REFERENCES Rol(IDRol) ON DELETE RESTRICT,
    IDOrganizacion INT NOT NULL REFERENCES Organizacion(IDOrganizacion) ON DELETE RESTRICT,
    FechaCreacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Auditoria
CREATE TABLE IF NOT EXISTS Auditoria (
    IDAuditoria SERIAL PRIMARY KEY,
    IDUsuario INT REFERENCES Usuario(IDUsuario) ON DELETE SET NULL,
    TablaAfectada VARCHAR(100) NOT NULL,
    AccionRealizada VARCHAR(50) NOT NULL,
    FechaHora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Detalle TEXT
);

-- 5. TipoCentro
CREATE TABLE IF NOT EXISTS TipoCentro (
    IDTipoCentro SERIAL PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL UNIQUE
);

-- 6. Ubicacion
CREATE TABLE IF NOT EXISTS Ubicacion (
    IDUbicacion SERIAL PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL,
    Direccion VARCHAR(255) NOT NULL
);

-- 7. Capacidad
CREATE TABLE IF NOT EXISTS Capacidad (
    IDCapacidad SERIAL PRIMARY KEY,
    Capacidad NUMERIC(12, 2) NOT NULL,
    UnidadMedida VARCHAR(20) DEFAULT 'unidades'
);

-- 8. Destino
CREATE TABLE IF NOT EXISTS Destino (
    IDDestino SERIAL PRIMARY KEY,
    Nombre VARCHAR(150) NOT NULL,
    Direccion VARCHAR(255),
    TipoDestino VARCHAR(100) NOT NULL
);

-- 9. Centro
CREATE TABLE IF NOT EXISTS Centro (
    IDCentro SERIAL PRIMARY KEY,
    Nombre VARCHAR(150) NOT NULL,
    Direccion VARCHAR(255) NOT NULL,
    IDTipoCentro INT NOT NULL REFERENCES TipoCentro(IDTipoCentro),
    IDUbicacion INT NOT NULL REFERENCES Ubicacion(IDUbicacion),
    IDCapacidad INT NOT NULL REFERENCES Capacidad(IDCapacidad),
    IDDestino INT REFERENCES Destino(IDDestino)
);

-- 10. Nodo
CREATE TABLE IF NOT EXISTS Nodo (
    IDNodo SERIAL PRIMARY KEY,
    TipoNodo VARCHAR(50) NOT NULL,
    IDCentro INT NOT NULL REFERENCES Centro(IDCentro) ON DELETE CASCADE
);

-- 11. EscenarioRed
CREATE TABLE IF NOT EXISTS EscenarioRed (
    IDEscenario SERIAL PRIMARY KEY,
    NombreEscenario VARCHAR(150) NOT NULL,
    FechaSimulacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    IDUsuario INT NOT NULL REFERENCES Usuario(IDUsuario)
);

-- 12. Arista
CREATE TABLE IF NOT EXISTS Arista (
    IDArista SERIAL PRIMARY KEY,
    IDEscenario INT NOT NULL REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE,
    IDNodo INT NOT NULL REFERENCES Nodo(IDNodo),
    IDNodoDestino INT REFERENCES Nodo(IDNodo),
    CapacidadFlujo NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
    DistanciaKM NUMERIC(12, 2) DEFAULT 15.0,
    CostoUnitario NUMERIC(12, 2) DEFAULT 2.5
);

-- 13. ResultadoFlujo
CREATE TABLE IF NOT EXISTS ResultadoFlujo (
    IDResultado SERIAL PRIMARY KEY,
    IDEscenario INT NOT NULL UNIQUE REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE,
    FlujoMax NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
    CostoMinTotal NUMERIC(12, 2) NOT NULL DEFAULT 0.0
);

-- 14. Categoria
CREATE TABLE IF NOT EXISTS Categoria (
    IDCategoria SERIAL PRIMARY KEY,
    NombreCategoria VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 15. Marca
CREATE TABLE IF NOT EXISTS Marca (
    IDMarca SERIAL PRIMARY KEY,
    NombreMarca VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 16. Condicion
CREATE TABLE IF NOT EXISTS Condicion (
    IDCondicion SERIAL PRIMARY KEY,
    NombreCondicion VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 17. Lote
CREATE TABLE IF NOT EXISTS Lote (
    IDLote SERIAL PRIMARY KEY,
    CodigoLote VARCHAR(50) NOT NULL UNIQUE,
    FechaRegistro DATE NOT NULL DEFAULT CURRENT_DATE
);

-- 18. Tratamiento
CREATE TABLE IF NOT EXISTS Tratamiento (
    IDTratamiento SERIAL PRIMARY KEY,
    NombreTratamiento VARCHAR(100) NOT NULL,
    FechaTratamiento DATE NOT NULL DEFAULT CURRENT_DATE,
    Descripcion TEXT
);

-- 19. Dispositivo
CREATE TABLE IF NOT EXISTS Dispositivo (
    IDDispositivo SERIAL PRIMARY KEY,
    UUID VARCHAR(64),
    NumeroSerie VARCHAR(100) NOT NULL UNIQUE,
    Clasificacion VARCHAR(100) NOT NULL,
    IDCategoria INT NOT NULL REFERENCES Categoria(IDCategoria),
    IDMarca INT NOT NULL REFERENCES Marca(IDMarca),
    IDCondicion INT NOT NULL REFERENCES Condicion(IDCondicion),
    IDLote INT NOT NULL REFERENCES Lote(IDLote),
    IDCentro INT NOT NULL REFERENCES Centro(IDCentro),
    IDUsuario INT NOT NULL REFERENCES Usuario(IDUsuario),
    IDTratamiento INT REFERENCES Tratamiento(IDTratamiento),
    IDResultado INT REFERENCES ResultadoFlujo(IDResultado),
    FechaRegistro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 20. Estado (Historial trazable)
CREATE TABLE IF NOT EXISTS Estado (
    IDHistorial SERIAL PRIMARY KEY,
    IDDispositivo INT NOT NULL REFERENCES Dispositivo(IDDispositivo) ON DELETE CASCADE,
    FechaCreacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Estado VARCHAR(50) NOT NULL
);

-- 21. Solicitud
CREATE TABLE IF NOT EXISTS Solicitud (
    IDSolicitud SERIAL PRIMARY KEY,
    UUID VARCHAR(64),
    IDUsuario INT NOT NULL REFERENCES Usuario(IDUsuario),
    IDCentro INT NOT NULL REFERENCES Centro(IDCentro),
    FechaCreacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Estado VARCHAR(50) NOT NULL DEFAULT 'Pendiente'
);

-- 22. Movimiento
CREATE TABLE IF NOT EXISTS Movimiento (
    IDMovimiento SERIAL PRIMARY KEY,
    UUID VARCHAR(64),
    IDSolicitud INT NOT NULL REFERENCES Solicitud(IDSolicitud) ON DELETE CASCADE,
    Fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Tipo VARCHAR(50) NOT NULL
);

-- 23. Recoleccion
CREATE TABLE IF NOT EXISTS Recoleccion (
    IDRecoleccion SERIAL PRIMARY KEY,
    IDMovimiento INT NOT NULL UNIQUE REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE,
    FechaProgramada DATE NOT NULL,
    FechaEfectiva DATE,
    DireccionRecoleccion VARCHAR(255) NOT NULL,
    NombreTransportista VARCHAR(150) NOT NULL,
    Observaciones TEXT
);

-- 24. Recepcion
CREATE TABLE IF NOT EXISTS Recepcion (
    IDRecepcion SERIAL PRIMARY KEY,
    IDMovimiento INT NOT NULL UNIQUE REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE,
    FechaRecepcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 25. EvaluacionTecnica
CREATE TABLE IF NOT EXISTS EvaluacionTecnica (
    IDEvaluacion SERIAL PRIMARY KEY,
    UUID VARCHAR(64),
    IDUsuario INT NOT NULL REFERENCES Usuario(IDUsuario),
    IDDispositivo INT REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL,
    Fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    Diagnostico TEXT NOT NULL,
    CostoEstimado NUMERIC(12, 2) NOT NULL DEFAULT 0.0
);

-- 26. Evidencia
CREATE TABLE IF NOT EXISTS Evidencia (
    IDEvidencia SERIAL PRIMARY KEY,
    UUID VARCHAR(64),
    IDEvaluacion INT NOT NULL REFERENCES EvaluacionTecnica(IDEvaluacion) ON DELETE CASCADE,
    RutaURL_S3 VARCHAR(500) NOT NULL,
    Tipo VARCHAR(50) NOT NULL
);

-- 27. Inventario
CREATE TABLE IF NOT EXISTS Inventario (
    IDInventario SERIAL PRIMARY KEY,
    IDCentro INT NOT NULL REFERENCES Centro(IDCentro) ON DELETE CASCADE,
    IDDispositivo INT REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL,
    Estante_Pasillo VARCHAR(100) NOT NULL,
    FechaIngreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 28. Alerta
CREATE TABLE IF NOT EXISTS Alerta (
    IDAlerta SERIAL PRIMARY KEY,
    IDInventario INT REFERENCES Inventario(IDInventario) ON DELETE SET NULL,
    Nombre VARCHAR(150) NOT NULL,
    Tipo VARCHAR(50) NOT NULL,
    FechaCreacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Activa INT DEFAULT 1
);

-- 29. Indicador
CREATE TABLE IF NOT EXISTS Indicador (
    IDIndicador SERIAL PRIMARY KEY,
    IDInventario INT REFERENCES Inventario(IDInventario) ON DELETE SET NULL,
    Nombre VARCHAR(150) NOT NULL,
    Tipo VARCHAR(50) NOT NULL,
    Valor NUMERIC(12, 2) DEFAULT 0.0
);
