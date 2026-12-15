-- EcoRAEE Cloud - Database Schema
-- Compatible con SQLite (Node.js native node:sqlite DatabaseSync)
PRAGMA foreign_keys = ON;

-- 1. Rol
CREATE TABLE IF NOT EXISTS Rol (
    IDRol INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreRol TEXT NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 2. Organizacion
CREATE TABLE IF NOT EXISTS Organizacion (
    IDOrganizacion INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreEmpresa TEXT NOT NULL,
    RUC_NIT TEXT NOT NULL UNIQUE,
    Direccion TEXT,
    Telefono TEXT
);

-- 3. Usuario
CREATE TABLE IF NOT EXISTS Usuario (
    IDUsuario INTEGER PRIMARY KEY AUTOINCREMENT,
    Nombre TEXT NOT NULL,
    Correo TEXT NOT NULL UNIQUE,
    Contrasena TEXT NOT NULL,
    IDRol INTEGER NOT NULL,
    IDOrganizacion INTEGER NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDRol) REFERENCES Rol(IDRol) ON DELETE RESTRICT,
    FOREIGN KEY (IDOrganizacion) REFERENCES Organizacion(IDOrganizacion) ON DELETE RESTRICT
);

-- 4. Auditoria
CREATE TABLE IF NOT EXISTS Auditoria (
    IDAuditoria INTEGER PRIMARY KEY AUTOINCREMENT,
    IDUsuario INTEGER,
    TablaAfectada TEXT NOT NULL,
    AccionRealizada TEXT NOT NULL,
    FechaHora DATETIME DEFAULT CURRENT_TIMESTAMP,
    Detalle TEXT,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario) ON DELETE SET NULL
);

-- 5. TipoCentro
CREATE TABLE IF NOT EXISTS TipoCentro (
    IDTipoCentro INTEGER PRIMARY KEY AUTOINCREMENT,
    Nombre TEXT NOT NULL UNIQUE
);

-- 6. Ubicacion
CREATE TABLE IF NOT EXISTS Ubicacion (
    IDUbicacion INTEGER PRIMARY KEY AUTOINCREMENT,
    Nombre TEXT NOT NULL,
    Direccion TEXT NOT NULL,
    Ciudad TEXT DEFAULT 'Quito',
    Latitud REAL,
    Longitud REAL
);

-- 7. Capacidad
CREATE TABLE IF NOT EXISTS Capacidad (
    IDCapacidad INTEGER PRIMARY KEY AUTOINCREMENT,
    Capacidad REAL NOT NULL,
    UnidadMedida TEXT DEFAULT 'unidades'
);

-- 8. Destino
CREATE TABLE IF NOT EXISTS Destino (
    IDDestino INTEGER PRIMARY KEY AUTOINCREMENT,
    Nombre TEXT NOT NULL,
    Direccion TEXT,
    TipoDestino TEXT NOT NULL
);

-- 9. Centro
CREATE TABLE IF NOT EXISTS Centro (
    IDCentro INTEGER PRIMARY KEY AUTOINCREMENT,
    Nombre TEXT NOT NULL,
    Direccion TEXT NOT NULL,
    ImagenURL TEXT,
    MapaURL TEXT,
    Latitud REAL,
    Longitud REAL,
    IDTipoCentro INTEGER NOT NULL,
    IDUbicacion INTEGER NOT NULL,
    IDCapacidad INTEGER NOT NULL,
    IDDestino INTEGER,
    FOREIGN KEY (IDTipoCentro) REFERENCES TipoCentro(IDTipoCentro),
    FOREIGN KEY (IDUbicacion) REFERENCES Ubicacion(IDUbicacion),
    FOREIGN KEY (IDCapacidad) REFERENCES Capacidad(IDCapacidad),
    FOREIGN KEY (IDDestino) REFERENCES Destino(IDDestino)
);

-- 10. Nodo
CREATE TABLE IF NOT EXISTS Nodo (
    IDNodo INTEGER PRIMARY KEY AUTOINCREMENT,
    TipoNodo TEXT NOT NULL,
    IDCentro INTEGER NOT NULL,
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro) ON DELETE CASCADE
);

-- 11. EscenarioRed
CREATE TABLE IF NOT EXISTS EscenarioRed (
    IDEscenario INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreEscenario TEXT NOT NULL,
    FechaSimulacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    IDUsuario INTEGER NOT NULL,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario)
);

-- 12. Arista
CREATE TABLE IF NOT EXISTS Arista (
    IDArista INTEGER PRIMARY KEY AUTOINCREMENT,
    IDEscenario INTEGER NOT NULL,
    IDNodo INTEGER NOT NULL,
    IDNodoDestino INTEGER,
    CapacidadFlujo REAL NOT NULL DEFAULT 0.0,
    DistanciaKM REAL DEFAULT 15.0,
    CostoUnitario REAL DEFAULT 2.5,
    FOREIGN KEY (IDEscenario) REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE,
    FOREIGN KEY (IDNodo) REFERENCES Nodo(IDNodo),
    FOREIGN KEY (IDNodoDestino) REFERENCES Nodo(IDNodo)
);

-- 13. ResultadoFlujo
CREATE TABLE IF NOT EXISTS ResultadoFlujo (
    IDResultado INTEGER PRIMARY KEY AUTOINCREMENT,
    IDEscenario INTEGER NOT NULL UNIQUE,
    FlujoMax REAL NOT NULL DEFAULT 0.0,
    CostoMinTotal REAL NOT NULL DEFAULT 0.0,
    FOREIGN KEY (IDEscenario) REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE
);

-- 14. Categoria
CREATE TABLE IF NOT EXISTS Categoria (
    IDCategoria INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreCategoria TEXT NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 15. Marca
CREATE TABLE IF NOT EXISTS Marca (
    IDMarca INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreMarca TEXT NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 16. Condicion
CREATE TABLE IF NOT EXISTS Condicion (
    IDCondicion INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreCondicion TEXT NOT NULL UNIQUE,
    Descripcion TEXT
);

-- 17. Lote
CREATE TABLE IF NOT EXISTS Lote (
    IDLote INTEGER PRIMARY KEY AUTOINCREMENT,
    CodigoLote TEXT NOT NULL UNIQUE,
    FechaRegistro DATE NOT NULL DEFAULT CURRENT_DATE
);

-- 18. Tratamiento
CREATE TABLE IF NOT EXISTS Tratamiento (
    IDTratamiento INTEGER PRIMARY KEY AUTOINCREMENT,
    NombreTratamiento TEXT NOT NULL,
    FechaTratamiento DATE NOT NULL DEFAULT CURRENT_DATE,
    Descripcion TEXT
);

-- 19. Dispositivo
CREATE TABLE IF NOT EXISTS Dispositivo (
    IDDispositivo INTEGER PRIMARY KEY AUTOINCREMENT,
    UUID TEXT,
    NumeroSerie TEXT NOT NULL UNIQUE,
    Clasificacion TEXT NOT NULL,
    PesoKg REAL DEFAULT 0.0,
    ImagenURL TEXT,
    IDCategoria INTEGER NOT NULL,
    IDMarca INTEGER NOT NULL,
    IDCondicion INTEGER NOT NULL,
    IDLote INTEGER NOT NULL,
    IDCentro INTEGER NOT NULL,
    IDUsuario INTEGER NOT NULL,
    IDTratamiento INTEGER,
    IDResultado INTEGER,
    FechaRegistro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDCategoria) REFERENCES Categoria(IDCategoria),
    FOREIGN KEY (IDMarca) REFERENCES Marca(IDMarca),
    FOREIGN KEY (IDCondicion) REFERENCES Condicion(IDCondicion),
    FOREIGN KEY (IDLote) REFERENCES Lote(IDLote),
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro),
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDTratamiento) REFERENCES Tratamiento(IDTratamiento),
    FOREIGN KEY (IDResultado) REFERENCES ResultadoFlujo(IDResultado)
);

-- 20. Estado (Historial del Estado del Dispositivo)
CREATE TABLE IF NOT EXISTS Estado (
    IDHistorial INTEGER PRIMARY KEY AUTOINCREMENT,
    IDDispositivo INTEGER NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Estado TEXT NOT NULL,
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE CASCADE
);

-- 21. Solicitud
CREATE TABLE IF NOT EXISTS Solicitud (
    IDSolicitud INTEGER PRIMARY KEY AUTOINCREMENT,
    UUID TEXT,
    IDUsuario INTEGER NOT NULL,
    IDCentro INTEGER NOT NULL,
    IDDispositivo INTEGER,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Estado TEXT NOT NULL DEFAULT 'Pendiente',
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro),
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL
);

-- 22. Movimiento
CREATE TABLE IF NOT EXISTS Movimiento (
    IDMovimiento INTEGER PRIMARY KEY AUTOINCREMENT,
    UUID TEXT,
    IDSolicitud INTEGER NOT NULL,
    Fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    Tipo TEXT NOT NULL,
    FOREIGN KEY (IDSolicitud) REFERENCES Solicitud(IDSolicitud) ON DELETE CASCADE
);

-- 23. Recoleccion
CREATE TABLE IF NOT EXISTS Recoleccion (
    IDRecoleccion INTEGER PRIMARY KEY AUTOINCREMENT,
    IDMovimiento INTEGER NOT NULL UNIQUE,
    FechaProgramada DATE NOT NULL,
    FechaEfectiva DATE,
    DireccionRecoleccion TEXT NOT NULL,
    NombreTransportista TEXT NOT NULL,
    Observaciones TEXT,
    FOREIGN KEY (IDMovimiento) REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE
);

-- 24. Recepcion
CREATE TABLE IF NOT EXISTS Recepcion (
    IDRecepcion INTEGER PRIMARY KEY AUTOINCREMENT,
    IDMovimiento INTEGER NOT NULL UNIQUE,
    FechaRecepcion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDMovimiento) REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE
);

-- 25. EvaluacionTecnica
CREATE TABLE IF NOT EXISTS EvaluacionTecnica (
    IDEvaluacion INTEGER PRIMARY KEY AUTOINCREMENT,
    UUID TEXT,
    IDUsuario INTEGER NOT NULL,
    IDDispositivo INTEGER,
    Fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    Diagnostico TEXT NOT NULL,
    CostoEstimado REAL NOT NULL DEFAULT 0.0,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL
);

-- 26. Evidencia
CREATE TABLE IF NOT EXISTS Evidencia (
    IDEvidencia INTEGER PRIMARY KEY AUTOINCREMENT,
    UUID TEXT,
    IDEvaluacion INTEGER NOT NULL,
    RutaURL_S3 TEXT NOT NULL,
    Tipo TEXT NOT NULL,
    FOREIGN KEY (IDEvaluacion) REFERENCES EvaluacionTecnica(IDEvaluacion) ON DELETE CASCADE
);

-- 27. Inventario
CREATE TABLE IF NOT EXISTS Inventario (
    IDInventario INTEGER PRIMARY KEY AUTOINCREMENT,
    IDCentro INTEGER NOT NULL,
    IDDispositivo INTEGER,
    Estante_Pasillo TEXT NOT NULL,
    FechaIngreso DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro) ON DELETE CASCADE,
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL
);

-- 28. Alerta
CREATE TABLE IF NOT EXISTS Alerta (
    IDAlerta INTEGER PRIMARY KEY AUTOINCREMENT,
    IDInventario INTEGER,
    Nombre TEXT NOT NULL,
    Tipo TEXT NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Activa INTEGER DEFAULT 1,
    FOREIGN KEY (IDInventario) REFERENCES Inventario(IDInventario) ON DELETE SET NULL
);

-- 29. Indicador
CREATE TABLE IF NOT EXISTS Indicador (
    IDIndicador INTEGER PRIMARY KEY AUTOINCREMENT,
    IDInventario INTEGER,
    Nombre TEXT NOT NULL,
    Tipo TEXT NOT NULL,
    Valor REAL DEFAULT 0.0,
    FOREIGN KEY (IDInventario) REFERENCES Inventario(IDInventario) ON DELETE SET NULL
);

