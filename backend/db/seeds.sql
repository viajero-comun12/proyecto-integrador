-- Datos iniciales y de prueba para EcoRAEE Cloud
PRAGMA foreign_keys = ON;

-- 1. Rol
INSERT OR IGNORE INTO Rol (IDRol, NombreRol, Descripcion) VALUES
(1, 'Administrador', 'Control total de la plataforma y usuarios'),
(2, 'Operador Logístico', 'Gestión de recolecciones, transportes y recepción en centros'),
(3, 'Técnico Evaluador', 'Diagnóstico técnico, clasificación y registro de evidencias'),
(4, 'Gestor Ambiental', 'Supervisión de tratamientos, inventario y trazabilidad'),
(5, 'Auditor de Calidad', 'Revisión y verificación de cumplimiento normativo');

-- 2. Organizacion
INSERT OR IGNORE INTO Organizacion (IDOrganizacion, NombreEmpresa, RUC_NIT, Direccion, Telefono) VALUES
(1, 'EcoRAEE Soluciones S.A.C.', '20601234567', 'Av. Industrial 450, Lima', '+51 1 555-0101'),
(2, 'ReciclaTech Latinoamérica', '20789012345', 'Calle Los Plásticos 120, Callao', '+51 1 555-0202'),
(3, 'GreenCycle Operaciones S.A.', '20987654321', 'Zona Franca Parque Industrial, Arequipa', '+51 54 444-1234'),
(4, 'EcoLogística Verde E.I.R.L.', '20456789012', 'Carretera Central Km 14.5, Ate', '+51 1 555-0303');

-- 3. Usuario
INSERT OR IGNORE INTO Usuario (IDUsuario, Nombre, Correo, Contrasena, IDRol, IDOrganizacion) VALUES
(1, 'Carlos Mendoza', 'admin@ecoraee.cloud', 'Admin1234!', 1, 1),
(2, 'Valeria Torres', 'v.torres@ecoraee.cloud', 'Operador123!', 2, 1),
(3, 'Ing. Jorge Ramirez', 'j.ramirez@reciclatech.com', 'Tecnico123!', 3, 2),
(4, 'Sofia Alvarado', 's.alvarado@greencycle.org', 'Gestor123!', 4, 3),
(5, 'Martin Paredes', 'auditor@ecoraee.cloud', 'Auditor123!', 5, 1);

-- 4. Auditoria
INSERT OR IGNORE INTO Auditoria (IDAuditoria, IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle) VALUES
(1, 1, 'Usuario', 'INSERT', '2026-11-01 08:30:00', 'Creación de usuarios iniciales del sistema EcoRAEE Cloud'),
(2, 1, 'Centro', 'INSERT', '2026-11-01 08:45:00', 'Configuración de Centros de Acopio y Plantas'),
(3, 2, 'Solicitud', 'INSERT', '2026-11-01 09:15:00', 'Registro de solicitud de retiro masivo de equipos corporativos');

-- 5. TipoCentro
INSERT OR IGNORE INTO TipoCentro (IDTipoCentro, Nombre) VALUES
(1, 'Centro de Acopio Primario'),
(2, 'Planta de Clasificación y Desensamble'),
(3, 'Centro de Almacenamiento Temporal'),
(4, 'Planta de Tratamiento Especializado');

-- 6. Ubicacion
INSERT OR IGNORE INTO Ubicacion (IDUbicacion, Nombre, Direccion) VALUES
(1, 'Sede Lima Norte', 'Av. Alfredo Mendiola 6230, Los Olivos'),
(2, 'Sede Callao Puerto', 'Av. Néstor Gambetta 3400, Callao'),
(3, 'Sede Sur Arequipa', 'Vía de Evitamiento Km 3.8, Cerro Colorado'),
(4, 'Sede Ate Logística', 'Av. Nicolás Ayllón 8900, Ate');

-- 7. Capacidad
INSERT OR IGNORE INTO Capacidad (IDCapacidad, Capacidad, UnidadMedida) VALUES
(1, 5000.0, 'unidades'),
(2, 18000.0, 'unidades'),
(3, 10000.0, 'unidades'),
(4, 25000.0, 'unidades');

-- 8. Destino
INSERT OR IGNORE INTO Destino (IDDestino, Nombre, Direccion, TipoDestino) VALUES
(1, 'Fundición Metalúrgica Nacional', 'Carretera Panamericana Sur Km 48', 'Recuperación de Metales Ferrosos'),
(2, 'Planta Refinadora EcoPrecious', 'Parque Tecnológico Chilca', 'Extracción de Metales Preciosos y Cobre'),
(3, 'EcoPlásticos del Pacífico', 'Av. Faucett 120, Ventanilla', 'Reciclaje Mecánico de Polímeros'),
(4, 'Relleno de Seguridad Autorizado BEF', 'Quebrada Huaycoloro s/n', 'Disposición Final Segura de Residuos Peligrosos');

-- 9. Centro
INSERT OR IGNORE INTO Centro (IDCentro, Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino) VALUES
(1, 'Centro Principal Acopio Lima Norte', 'Av. Alfredo Mendiola 6230, Los Olivos', 1, 1, 1, 1),
(2, 'Planta de Desensamble y Tratamiento Callao', 'Av. Néstor Gambetta 3400, Callao', 2, 2, 2, 2),
(3, 'Acopio Regional Arequipa', 'Vía de Evitamiento Km 3.8, Cerro Colorado', 3, 3, 3, 1),
(4, 'Hub Logístico y Desensamble Ate', 'Av. Nicolás Ayllón 8900, Ate', 2, 4, 4, 3);

-- 10. Nodo
INSERT OR IGNORE INTO Nodo (IDNodo, TipoNodo, IDCentro) VALUES
(1, 'Origen - Acopio', 1),
(2, 'Intermedio - Tratamiento', 2),
(3, 'Origen - Regional', 3),
(4, 'Destino - Hub Principal', 4);

-- 11. EscenarioRed
INSERT OR IGNORE INTO EscenarioRed (IDEscenario, NombreEscenario, FechaSimulacion, IDUsuario) VALUES
(1, 'Optimización Red de Transporte RAEE Q4-2026', '2026-11-01 10:00:00', 1),
(2, 'Ruta de Contingencia y Sobrecarga Callao', '2026-11-02 11:30:00', 2);

-- 12. Arista
INSERT OR IGNORE INTO Arista (IDArista, IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo) VALUES
(1, 1, 1, 2, 2500.0),
(2, 1, 2, 4, 2000.0),
(3, 1, 3, 4, 1800.0),
(4, 1, 1, 4, 1500.0),
(5, 2, 1, 4, 3000.0),
(6, 2, 3, 2, 1200.0);

-- 13. ResultadoFlujo
INSERT OR IGNORE INTO ResultadoFlujo (IDResultado, IDEscenario, FlujoMax, CostoMinTotal) VALUES
(1, 1, 5300.0, 14250.80),
(2, 2, 4200.0, 11890.50);

-- 14. Categoria
INSERT OR IGNORE INTO Categoria (IDCategoria, NombreCategoria, Descripcion) VALUES
(1, 'Equipos de Informática y Telecomunicaciones (TIC)', 'Computadoras, laptops, servidores, switches, smartphones'),
(2, 'Grandes Electrodomésticos', 'Refrigeradores, lavadoras, equipos de aire acondicionado'),
(3, 'Pequeños Electrodomésticos', 'Aspiradoras, microondas, cafeteras, tostadoras'),
(4, 'Aparatos Electrónicos de Consumo', 'Televisores, monitores, equipos de audio'),
(5, 'Herramientas Eléctricas y Electrónicas', 'Taladros, sierras eléctricas, soldadoras');

-- 15. Marca
INSERT OR IGNORE INTO Marca (IDMarca, NombreMarca, Descripcion) VALUES
(1, 'Dell Technologies', 'Equipos de cómputo y servidores empresariales'),
(2, 'HP Inc.', 'Laptops, impresoras y estaciones de trabajo'),
(3, 'Lenovo Group', 'ThinkPad, equipos todo-en-uno y monitores'),
(4, 'Samsung Electronics', 'Dispositivos móviles, monitores y pantallas'),
(5, 'LG Electronics', 'Electrodomésticos y pantallas comerciales'),
(6, 'Cisco Systems', 'Equipamiento de redes y switches industriales');

-- 16. Condicion
INSERT OR IGNORE INTO Condicion (IDCondicion, NombreCondicion, Descripcion) VALUES
(1, 'Operativo para Reúso', 'Aparato funcional, requiere limpieza o formateo para donación/segunda vida'),
(2, 'Falla Menor (Reparable)', 'Requiere reemplazo de componentes menores (batería, cargador, RAM)'),
(3, 'Para Desensamble y Canibalización', 'No operable en su totalidad, partes y circuitos recuperables'),
(4, 'Chatarra Electrónica (Reciclaje)', 'Destrucción controlada para recuperación de metales y polímeros');

-- 17. Lote
INSERT OR IGNORE INTO Lote (IDLote, CodigoLote, FechaRegistro) VALUES
(1, 'LOTE-2026-001', '2026-10-15'),
(2, 'LOTE-2026-002', '2026-10-22'),
(3, 'LOTE-2026-003', '2026-11-01'),
(4, 'LOTE-2026-004', '2026-11-02');

-- 18. Tratamiento
INSERT OR IGNORE INTO Tratamiento (IDTratamiento, NombreTratamiento, FechaTratamiento, Descripcion) VALUES
(1, 'Desensamble Manual y Separación de Circuitos', '2026-10-20', 'Extracción de placas madre, fuentes de poder y carcasas'),
(2, 'Descontaminación y Extracción de Baterías de Litio', '2026-10-25', 'Aislamiento seguro de celdas electroquímicas bajo protocolo'),
(3, 'Trituración y Separación Magnética de Metales', '2026-11-01', 'Procesamiento en molino con separación de hierro y aluminio'),
(4, 'Refurbishing y Borrado Seguro de Datos', '2026-11-02', 'Sobrescritura NIST 800-88 y verificación funcional');

-- 19. Dispositivo
INSERT OR IGNORE INTO Dispositivo (IDDispositivo, NumeroSerie, Clasificacion, IDCategoria, IDMarca, IDCondicion, IDLote, IDCentro, IDUsuario, IDTratamiento, IDResultado, FechaRegistro) VALUES
(1, 'RAEE-DELL-LAT-7490-001', 'Línea Gris / Informática', 1, 1, 2, 1, 2, 1, 4, 1, '2026-10-16 09:30:00'),
(2, 'RAEE-HP-ELITEDESK-800-02', 'Línea Gris / Informática', 1, 2, 3, 1, 2, 2, 1, 1, '2026-10-16 10:15:00'),
(3, 'RAEE-LEN-T480-SERIAL-09', 'Línea Gris / Informática', 1, 3, 1, 2, 1, 3, 4, 1, '2026-10-23 11:00:00'),
(4, 'RAEE-CISCO-CATALYST-2960', 'Redes y Telecomunicaciones', 1, 6, 1, 2, 4, 1, 4, 1, '2026-10-24 14:20:00'),
(5, 'RAEE-SAMS-MON-27FHD-88', 'Aparatos de Consumo', 4, 4, 4, 3, 2, 3, 3, 2, '2026-11-01 08:45:00'),
(6, 'RAEE-LG-MICRO-WAVE-INV', 'Pequeños Electrodomésticos', 3, 5, 4, 3, 1, 2, 3, 2, '2026-11-01 10:10:00'),
(7, 'RAEE-DELL-POWEREDGE-R730', 'Servidores y DataCenter', 1, 1, 3, 4, 4, 1, 1, 1, '2026-11-02 09:00:00'),
(8, 'RAEE-SAMS-GALAXY-S20-FE', 'Telefonía Celular', 1, 4, 2, 4, 2, 3, 2, 2, '2026-11-02 11:15:00');

-- 20. Estado (Historial trazable)
INSERT OR IGNORE INTO Estado (IDHistorial, IDDispositivo, FechaCreacion, Estado) VALUES
(1, 1, '2026-10-16 09:30:00', 'Registrado'),
(2, 1, '2026-10-18 10:00:00', 'En Transporte'),
(3, 1, '2026-10-19 14:00:00', 'Recepcionado en Planta'),
(4, 1, '2026-10-21 16:30:00', 'En Diagnóstico'),
(5, 1, '2026-10-25 11:20:00', 'En Tratamiento / Refurbish'),
(6, 2, '2026-10-16 10:15:00', 'Registrado'),
(7, 2, '2026-10-19 14:10:00', 'Recepcionado en Planta'),
(8, 2, '2026-10-22 09:00:00', 'En Desensamble'),
(9, 3, '2026-10-23 11:00:00', 'Registrado'),
(10, 3, '2026-10-24 15:30:00', 'Aprobado para Reúso'),
(11, 4, '2026-10-24 14:20:00', 'Registrado'),
(12, 4, '2026-10-26 12:00:00', 'Almacenado Operativo'),
(13, 5, '2026-11-01 08:45:00', 'Registrado'),
(14, 5, '2026-11-01 16:00:00', 'En Trituración'),
(15, 6, '2026-11-01 10:10:00', 'Registrado'),
(16, 7, '2026-11-02 09:00:00', 'Registrado'),
(17, 7, '2026-11-02 13:00:00', 'En Desensamble Crítico'),
(18, 8, '2026-11-02 11:15:00', 'Registrado');

-- 21. Solicitud
INSERT OR IGNORE INTO Solicitud (IDSolicitud, IDUsuario, IDCentro, FechaCreacion, Estado) VALUES
(1, 1, 1, '2026-10-14 08:00:00', 'Completada'),
(2, 2, 2, '2026-10-20 10:30:00', 'Completada'),
(3, 3, 4, '2026-11-01 09:15:00', 'En Recolección'),
(4, 4, 3, '2026-11-02 14:00:00', 'Pendiente');

-- 22. Movimiento
INSERT OR IGNORE INTO Movimiento (IDMovimiento, IDSolicitud, Fecha, Tipo) VALUES
(1, 1, '2026-10-15 09:00:00', 'Recolección'),
(2, 1, '2026-10-15 15:30:00', 'Recepción'),
(3, 2, '2026-10-21 08:30:00', 'Recolección'),
(4, 2, '2026-10-21 16:45:00', 'Recepción'),
(5, 3, '2026-11-02 08:00:00', 'Recolección');

-- 23. Recoleccion
INSERT OR IGNORE INTO Recoleccion (IDRecoleccion, IDMovimiento, FechaProgramada, FechaEfectiva, DireccionRecoleccion, NombreTransportista, Observaciones) VALUES
(1, 1, '2026-10-15', '2026-10-15', 'Av. República de Panamá 3400, San Isidro', 'Transportes Verdes Express (Placa ABC-901)', 'Retiro de 45 equipos informáticos de oficina corporativa'),
(2, 3, '2026-10-21', '2026-10-21', 'Calle Los Sauces 410, Miraflores', 'EcoCarga Perú (Placa T8U-220)', 'Retiro de equipos y servidores en desuso'),
(3, 5, '2026-11-02', NULL, 'Zona Industrial Lurín Km 32', 'Transportes Verdes Express (Placa B2C-554)', 'Recolección en curso programada con custodia ambiental');

-- 24. Recepcion
INSERT OR IGNORE INTO Recepcion (IDRecepcion, IDMovimiento, FechaRecepcion) VALUES
(1, 2, '2026-10-15 15:30:00'),
(2, 4, '2026-10-21 16:45:00');

-- 25. EvaluacionTecnica
INSERT OR IGNORE INTO EvaluacionTecnica (IDEvaluacion, IDUsuario, IDDispositivo, Fecha, Diagnostico, CostoEstimado) VALUES
(1, 3, 1, '2026-10-21', 'Laptop Dell con falla en batería y pasta térmica seca. Placa madre y procesador en estado óptimo. Apta para reemplazo de batería y donación escolar.', 45.00),
(2, 3, 2, '2026-10-22', 'Desktop HP con falla irrecuperable en chip gráfico soldado. Se recomienda desensamble para rescatar fuente de poder 80-Plus, memoria RAM DDR4 16GB y disipador de cobre.', 15.00),
(3, 3, 3, '2026-10-24', 'ThinkPad T480 operativa 100%. Solo requiere borrado seguro de datos mediante software certificado y limpieza exterior con solvente no conductivo.', 10.00),
(4, 3, 7, '2026-11-02', 'Servidor PowerEdge con 2 fuentes redundantes operativas. Placas de red fibra 10Gbps reusables. Discos duros pasan a destrucción y desmagnetización.', 75.00);

-- 26. Evidencia
INSERT OR IGNORE INTO Evidencia (IDEvidencia, IDEvaluacion, RutaURL_S3, Tipo) VALUES
(1, 1, 's3://ecoraee-evidencias/evaluaciones/eval-01-dell7490-frontal.jpg', 'Fotografía Frontal'),
(2, 1, 's3://ecoraee-evidencias/evaluaciones/eval-01-dell7490-diagnostico.pdf', 'Informe Técnico de Batería'),
(3, 2, 's3://ecoraee-evidencias/evaluaciones/eval-02-hpedesk-placa.jpg', 'Fotografía Placa Madre Dañada'),
(4, 3, 's3://ecoraee-evidencias/evaluaciones/eval-03-lenovo-wipe-cert.pdf', 'Certificado Borrado Seguro NIST'),
(5, 4, 's3://ecoraee-evidencias/evaluaciones/eval-04-poweredge-servidor.jpg', 'Fotografía de Inspección');

-- 27. Inventario
INSERT OR IGNORE INTO Inventario (IDInventario, IDCentro, IDDispositivo, Estante_Pasillo, FechaIngreso) VALUES
(1, 2, 1, 'Estante A1 - Bahía 04', '2026-10-19 14:30:00'),
(2, 2, 2, 'Estante B2 - Canasta Desensamble', '2026-10-19 14:40:00'),
(3, 1, 3, 'Estante R1 - Área Donaciones', '2026-10-24 16:00:00'),
(4, 4, 4, 'Rack C3 - Telecomunicaciones', '2026-10-26 12:30:00'),
(5, 2, 5, 'Zona Pallet 09 - Reciclaje Mecánico', '2026-11-01 09:00:00'),
(6, 4, 7, 'Estante Industrial D4 - Servidores', '2026-11-02 10:00:00');

-- 28. Alerta
INSERT OR IGNORE INTO Alerta (IDAlerta, IDInventario, Nombre, Tipo, FechaCreacion, Activa) VALUES
(1, 1, 'Batería inflada detectada en lote informático', 'Material Peligroso', '2026-10-21 11:00:00', 0),
(2, 5, 'Acumulación de pantallas de tubo y monitores cerca a umbral de seguridad', 'Capacidad Máxima', '2026-11-01 12:30:00', 1),
(3, 6, 'Llegada de equipo de alto valor / DataCenter requiere desmagnetización urgente', 'Seguridad de Datos', '2026-11-02 10:15:00', 1);

-- 29. Indicador
INSERT OR IGNORE INTO Indicador (IDIndicador, IDInventario, Nombre, Tipo, Valor) VALUES
(1, 1, 'Tasa de Recuperabilidad de Componentes', 'Eficiencia Circular (%)', 78.5),
(2, 2, 'Fracción de Metales Ferrosos Extraídos', 'Kg por Lote', 145.2),
(3, 3, 'Tiempo Promedio de Permanencia en Acopio', 'Días', 4.2),
(4, 4, 'Ahorro de Emisiones CO2 Evitadas', 'Kg CO2eq', 380.0);
