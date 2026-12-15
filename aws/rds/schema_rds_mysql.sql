-- ==============================================================================
-- EcoRAEE Cloud - Esquema DDL para Amazon RDS MySQL
-- Implementa las 29 tablas y relaciones del modelo EER aprobado
-- ==============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Rol
CREATE TABLE IF NOT EXISTS Rol (
    IDRol INT AUTO_INCREMENT PRIMARY KEY,
    NombreRol VARCHAR(50) NOT NULL UNIQUE,
    Descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Organizacion
CREATE TABLE IF NOT EXISTS Organizacion (
    IDOrganizacion INT AUTO_INCREMENT PRIMARY KEY,
    NombreEmpresa VARCHAR(150) NOT NULL,
    RUC_NIT VARCHAR(50) NOT NULL UNIQUE,
    Direccion VARCHAR(255),
    Telefono VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Usuario
CREATE TABLE IF NOT EXISTS Usuario (
    IDUsuario INT AUTO_INCREMENT PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL,
    Correo VARCHAR(120) NOT NULL UNIQUE,
    Contrasena VARCHAR(255) NOT NULL,
    IDRol INT NOT NULL,
    IDOrganizacion INT NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDRol) REFERENCES Rol(IDRol) ON DELETE RESTRICT,
    FOREIGN KEY (IDOrganizacion) REFERENCES Organizacion(IDOrganizacion) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Auditoria
CREATE TABLE IF NOT EXISTS Auditoria (
    IDAuditoria INT AUTO_INCREMENT PRIMARY KEY,
    IDUsuario INT,
    TablaAfectada VARCHAR(100) NOT NULL,
    AccionRealizada VARCHAR(50) NOT NULL,
    FechaHora DATETIME DEFAULT CURRENT_TIMESTAMP,
    Detalle TEXT,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. TipoCentro
CREATE TABLE IF NOT EXISTS TipoCentro (
    IDTipoCentro INT AUTO_INCREMENT PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Ubicacion
CREATE TABLE IF NOT EXISTS Ubicacion (
    IDUbicacion INT AUTO_INCREMENT PRIMARY KEY,
    Nombre VARCHAR(100) NOT NULL,
    Direccion VARCHAR(255) NOT NULL,
    Ciudad VARCHAR(100) DEFAULT 'Quito',
    Latitud DECIMAL(10, 6),
    Longitud DECIMAL(10, 6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Capacidad
CREATE TABLE IF NOT EXISTS Capacidad (
    IDCapacidad INT AUTO_INCREMENT PRIMARY KEY,
    Capacidad DECIMAL(12, 2) NOT NULL,
    UnidadMedida VARCHAR(20) DEFAULT 'unidades'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Destino
CREATE TABLE IF NOT EXISTS Destino (
    IDDestino INT AUTO_INCREMENT PRIMARY KEY,
    Nombre VARCHAR(150) NOT NULL,
    Direccion VARCHAR(255),
    TipoDestino VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Centro
CREATE TABLE IF NOT EXISTS Centro (
    IDCentro INT AUTO_INCREMENT PRIMARY KEY,
    Nombre VARCHAR(150) NOT NULL,
    Direccion VARCHAR(255) NOT NULL,
    ImagenURL VARCHAR(500),
    MapaURL VARCHAR(500),
    Latitud DECIMAL(10, 6),
    Longitud DECIMAL(10, 6),
    IDTipoCentro INT NOT NULL,
    IDUbicacion INT NOT NULL,
    IDCapacidad INT NOT NULL,
    IDDestino INT,
    FOREIGN KEY (IDTipoCentro) REFERENCES TipoCentro(IDTipoCentro),
    FOREIGN KEY (IDUbicacion) REFERENCES Ubicacion(IDUbicacion),
    FOREIGN KEY (IDCapacidad) REFERENCES Capacidad(IDCapacidad),
    FOREIGN KEY (IDDestino) REFERENCES Destino(IDDestino)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Nodo
CREATE TABLE IF NOT EXISTS Nodo (
    IDNodo INT AUTO_INCREMENT PRIMARY KEY,
    TipoNodo VARCHAR(50) NOT NULL,
    IDCentro INT NOT NULL,
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. EscenarioRed
CREATE TABLE IF NOT EXISTS EscenarioRed (
    IDEscenario INT AUTO_INCREMENT PRIMARY KEY,
    NombreEscenario VARCHAR(150) NOT NULL,
    FechaSimulacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    IDUsuario INT NOT NULL,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 12. Arista
CREATE TABLE IF NOT EXISTS Arista (
    IDArista INT AUTO_INCREMENT PRIMARY KEY,
    IDEscenario INT NOT NULL,
    IDNodo INT NOT NULL,
    IDNodoDestino INT,
    CapacidadFlujo DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
    DistanciaKM DECIMAL(12, 2) DEFAULT 15.0,
    CostoUnitario DECIMAL(12, 2) DEFAULT 2.5,
    FOREIGN KEY (IDEscenario) REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE,
    FOREIGN KEY (IDNodo) REFERENCES Nodo(IDNodo),
    FOREIGN KEY (IDNodoDestino) REFERENCES Nodo(IDNodo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 13. ResultadoFlujo
CREATE TABLE IF NOT EXISTS ResultadoFlujo (
    IDResultado INT AUTO_INCREMENT PRIMARY KEY,
    IDEscenario INT NOT NULL UNIQUE,
    FlujoMax DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
    CostoMinTotal DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
    FOREIGN KEY (IDEscenario) REFERENCES EscenarioRed(IDEscenario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 14. Categoria
CREATE TABLE IF NOT EXISTS Categoria (
    IDCategoria INT AUTO_INCREMENT PRIMARY KEY,
    NombreCategoria VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 15. Marca
CREATE TABLE IF NOT EXISTS Marca (
    IDMarca INT AUTO_INCREMENT PRIMARY KEY,
    NombreMarca VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 16. Condicion
CREATE TABLE IF NOT EXISTS Condicion (
    IDCondicion INT AUTO_INCREMENT PRIMARY KEY,
    NombreCondicion VARCHAR(100) NOT NULL UNIQUE,
    Descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 17. Lote
CREATE TABLE IF NOT EXISTS Lote (
    IDLote INT AUTO_INCREMENT PRIMARY KEY,
    CodigoLote VARCHAR(50) NOT NULL UNIQUE,
    FechaRegistro DATE NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 18. Tratamiento
CREATE TABLE IF NOT EXISTS Tratamiento (
    IDTratamiento INT AUTO_INCREMENT PRIMARY KEY,
    NombreTratamiento VARCHAR(100) NOT NULL,
    FechaTratamiento DATE NOT NULL,
    Descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 19. Dispositivo
CREATE TABLE IF NOT EXISTS Dispositivo (
    IDDispositivo INT AUTO_INCREMENT PRIMARY KEY,
    UUID VARCHAR(64),
    NumeroSerie VARCHAR(100) NOT NULL UNIQUE,
    Clasificacion VARCHAR(100) NOT NULL,
    PesoKg DECIMAL(10, 2) DEFAULT 0.0,
    ImagenURL VARCHAR(500),
    IDCategoria INT NOT NULL,
    IDMarca INT NOT NULL,
    IDCondicion INT NOT NULL,
    IDLote INT NOT NULL,
    IDCentro INT NOT NULL,
    IDUsuario INT NOT NULL,
    IDTratamiento INT,
    IDResultado INT,
    FechaRegistro DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDCategoria) REFERENCES Categoria(IDCategoria),
    FOREIGN KEY (IDMarca) REFERENCES Marca(IDMarca),
    FOREIGN KEY (IDCondicion) REFERENCES Condicion(IDCondicion),
    FOREIGN KEY (IDLote) REFERENCES Lote(IDLote),
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro),
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDTratamiento) REFERENCES Tratamiento(IDTratamiento),
    FOREIGN KEY (IDResultado) REFERENCES ResultadoFlujo(IDResultado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 20. Estado (Historial trazable)
CREATE TABLE IF NOT EXISTS Estado (
    IDHistorial INT AUTO_INCREMENT PRIMARY KEY,
    IDDispositivo INT NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Estado VARCHAR(50) NOT NULL,
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 21. Solicitud
CREATE TABLE IF NOT EXISTS Solicitud (
    IDSolicitud INT AUTO_INCREMENT PRIMARY KEY,
    UUID VARCHAR(64),
    IDUsuario INT NOT NULL,
    IDCentro INT NOT NULL,
    IDDispositivo INT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Estado VARCHAR(50) NOT NULL DEFAULT 'Pendiente',
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 22. Movimiento
CREATE TABLE IF NOT EXISTS Movimiento (
    IDMovimiento INT AUTO_INCREMENT PRIMARY KEY,
    UUID VARCHAR(64),
    IDSolicitud INT NOT NULL,
    Fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    Tipo VARCHAR(50) NOT NULL,
    FOREIGN KEY (IDSolicitud) REFERENCES Solicitud(IDSolicitud) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 23. Recoleccion
CREATE TABLE IF NOT EXISTS Recoleccion (
    IDRecoleccion INT AUTO_INCREMENT PRIMARY KEY,
    IDMovimiento INT NOT NULL UNIQUE,
    FechaProgramada DATE NOT NULL,
    FechaEfectiva DATE,
    DireccionRecoleccion VARCHAR(255) NOT NULL,
    NombreTransportista VARCHAR(150) NOT NULL,
    Observaciones TEXT,
    FOREIGN KEY (IDMovimiento) REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 24. Recepcion
CREATE TABLE IF NOT EXISTS Recepcion (
    IDRecepcion INT AUTO_INCREMENT PRIMARY KEY,
    IDMovimiento INT NOT NULL UNIQUE,
    FechaRecepcion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDMovimiento) REFERENCES Movimiento(IDMovimiento) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 25. EvaluacionTecnica
CREATE TABLE IF NOT EXISTS EvaluacionTecnica (
    IDEvaluacion INT AUTO_INCREMENT PRIMARY KEY,
    UUID VARCHAR(64),
    IDUsuario INT NOT NULL,
    IDDispositivo INT,
    Fecha DATE NOT NULL,
    Diagnostico TEXT NOT NULL,
    CostoEstimado DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
    FOREIGN KEY (IDUsuario) REFERENCES Usuario(IDUsuario),
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 26. Evidencia
CREATE TABLE IF NOT EXISTS Evidencia (
    IDEvidencia INT AUTO_INCREMENT PRIMARY KEY,
    UUID VARCHAR(64),
    IDEvaluacion INT NOT NULL,
    RutaURL_S3 VARCHAR(500) NOT NULL,
    Tipo VARCHAR(50) NOT NULL,
    FOREIGN KEY (IDEvaluacion) REFERENCES EvaluacionTecnica(IDEvaluacion) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 27. Inventario
CREATE TABLE IF NOT EXISTS Inventario (
    IDInventario INT AUTO_INCREMENT PRIMARY KEY,
    IDCentro INT NOT NULL,
    IDDispositivo INT,
    Estante_Pasillo VARCHAR(100) NOT NULL,
    FechaIngreso DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (IDCentro) REFERENCES Centro(IDCentro) ON DELETE CASCADE,
    FOREIGN KEY (IDDispositivo) REFERENCES Dispositivo(IDDispositivo) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 28. Alerta
CREATE TABLE IF NOT EXISTS Alerta (
    IDAlerta INT AUTO_INCREMENT PRIMARY KEY,
    IDInventario INT,
    Nombre VARCHAR(150) NOT NULL,
    Tipo VARCHAR(50) NOT NULL,
    FechaCreacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    Activa INT DEFAULT 1,
    FOREIGN KEY (IDInventario) REFERENCES Inventario(IDInventario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 29. Indicador
CREATE TABLE IF NOT EXISTS Indicador (
    IDIndicador INT AUTO_INCREMENT PRIMARY KEY,
    IDInventario INT,
    Nombre VARCHAR(150) NOT NULL,
    Tipo VARCHAR(50) NOT NULL,
    Valor DECIMAL(12, 2) DEFAULT 0.0,
    FOREIGN KEY (IDInventario) REFERENCES Inventario(IDInventario) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;
