-- =============================================================================
-- Datos iniciales reales de EcoRAEE Cloud — Quito, Ecuador (Grupo 1 - Fase 4)
-- Adaptado fielmente desde 02_DML.sql al esquema relacional de 29 tablas
-- =============================================================================
PRAGMA foreign_keys = ON;

-- 1. Rol
INSERT OR IGNORE INTO Rol (IDRol, NombreRol, Descripcion) VALUES
(1, 'Administrador', 'Administra catálogos, centros, usuarios y auditoría'),
(2, 'Técnico', 'Realiza evaluaciones técnicas, diagnósticos y tratamientos'),
(3, 'Operador', 'Gestiona recepción, inventario, solicitudes y transferencias');

-- 2. Organizacion (Quito, Ecuador)
INSERT OR IGNORE INTO Organizacion (IDOrganizacion, NombreEmpresa, RUC_NIT, Direccion, Telefono) VALUES
(1, 'EcoRAEE Ecuador S.A.', '1790000000001', 'Av. Amazonas N34-120, Quito', '022123456'),
(2, 'TechVerde Reciclaje', '1791234567001', 'Av. Maldonado S12-45, Quito', '022654321');

-- 3. Usuario
INSERT OR IGNORE INTO Usuario (IDUsuario, Nombre, Correo, Contrasena, IDRol, IDOrganizacion) VALUES
(1, 'Gustavo Zárate', 'g.zarate@ecoraee.ec', 'HASH_SHA256_ADMIN01', 1, 1),
(2, 'Silvia Paredes', 's.paredes@ecoraee.ec', 'HASH_SHA256_TEC01', 2, 1),
(3, 'Leonardo Agila', 'l.agila@ecoraee.ec', 'HASH_SHA256_OP01', 3, 1),
(4, 'María Chango', 'm.chango@ecoraee.ec', 'HASH_SHA256_TEC02', 2, 2);

-- 4. Auditoria
INSERT OR IGNORE INTO Auditoria (IDAuditoria, IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle) VALUES
(1, 1, 'Lote', 'INSERT', '2026-11-28 08:30:00', 'alta inicial de lote-001 y lote-002 [ip: 127.0.0.1 | operador: gustavo zárate | zona: quito]'),
(2, 2, 'EvaluacionTecnica', 'INSERT', '2026-12-02 10:15:00', 'registro de evaluaciones técnicas de sn-1 a sn-4 [ip: 127.0.0.1 | operador: silvia paredes | zona: quito]'),
(3, 3, 'Movimiento', 'INSERT', '2026-12-03 14:40:00', 'transferencia inicial de equipos a centros técnicos de quito [ip: 127.0.0.1 | operador: leonardo agila | zona: quito]');

-- 5. TipoCentro
INSERT OR IGNORE INTO TipoCentro (IDTipoCentro, Nombre) VALUES
(1, 'Acopio'),
(2, 'Tratamiento'),
(3, 'Distribución');

-- 6. Ubicacion (Coordenadas reales de Quito)
INSERT OR IGNORE INTO Ubicacion (IDUbicacion, Nombre, Direccion, Ciudad, Latitud, Longitud) VALUES
(1, 'Bodega A - Recepción', 'Av. Eloy Alfaro N45-10, Quito', 'Quito', -0.156200, -78.478300),
(2, 'Nave Taller Técnico', 'Av. Pedro Vicente Maldonado, Quito', 'Quito', -0.268900, -78.532100),
(3, 'Muelle Despacho Valle', 'Av. Interoceánica Km 8, Cumbayá, Quito', 'Quito', -0.204500, -78.431200),
(4, 'Bodega B - Cuarentena', 'Av. Eloy Alfaro N45-10, Quito', 'Quito', -0.156450, -78.478120);

-- 7. Capacidad
INSERT OR IGNORE INTO Capacidad (IDCapacidad, Capacidad, UnidadMedida) VALUES
(1, 15000.0, 'kg'),
(2, 25000.0, 'kg'),
(3, 10000.0, 'kg');

-- 8. Destino (Quito, Ecuador)
INSERT OR IGNORE INTO Destino (IDDestino, Nombre, Direccion, TipoDestino) VALUES
(1, 'Fundación Educación Digital', 'Av. 6 de Diciembre N21-30, Quito', 'Donación'),
(2, 'Taller Central Reacondicionamiento', 'Parque Industrial Norte, Quito', 'Reacondicionamiento'),
(3, 'Gestor Ambiental EcoRecicla', 'Parque Industrial Sur, Quito', 'Reciclaje'),
(4, 'Relleno de Seguridad Industrial', 'Zona Industrial Itulcachi, Quito', 'Disposición Final');

-- 9. Centro (Quito, Ecuador con mapas y coordenadas reales)
INSERT OR IGNORE INTO Centro (IDCentro, Nombre, Direccion, MapaURL, Latitud, Longitud, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino) VALUES
(1, 'Planta Norte', 'Av. Eloy Alfaro N45-10, Quito', '/maps/mapa-planta-norte.jpg', -0.156200, -78.478300, 1, 1, 1, 2),
(2, 'Planta Sur', 'Av. Pedro Vicente Maldonado, Quito', '/maps/mapa-planta-sur.jpg', -0.268900, -78.532100, 2, 2, 2, 3),
(3, 'Centro Valle', 'Av. Interoceánica Km 8, Cumbayá, Quito', '/maps/mapa-centro-valle.jpg', -0.204500, -78.431200, 3, 3, 3, 1);

-- 10. Nodo (Red logística de Quito)
INSERT OR IGNORE INTO Nodo (IDNodo, TipoNodo, IDCentro) VALUES
(1, 'Origen - Acopio', 1),
(2, 'Intermedio - Tratamiento', 2),
(3, 'Destino - Distribución Valle', 3);

-- 11. EscenarioRed
INSERT OR IGNORE INTO EscenarioRed (IDEscenario, NombreEscenario, FechaSimulacion, IDUsuario) VALUES
(1, 'Escenario Base Q4-2026 (Quito)', '2026-12-08 10:00:00', 1),
(2, 'Escenario Pico Recolección 2026 (Quito)', '2026-12-11 11:30:00', 1);

-- 12. Arista (Rutas logísticas entre plantas de Quito con distancias/costos reales aproximados)
INSERT OR IGNORE INTO Arista (IDArista, IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo, DistanciaKM, CostoUnitario) VALUES
(1, 1, 1, 2, 8000.0, 14.8, 2.20),
(2, 1, 1, 3, 5000.0, 11.2, 1.85),
(3, 1, 2, 3, 4500.0, 16.5, 2.40),
(4, 2, 1, 2, 9000.0, 14.8, 2.10),
(5, 2, 1, 3, 4000.0, 11.2, 1.95),
(6, 2, 3, 2, 3000.0, 16.5, 2.60);

-- 13. ResultadoFlujo
INSERT OR IGNORE INTO ResultadoFlujo (IDResultado, IDEscenario, FlujoMax, CostoMinTotal) VALUES
(1, 1, 13750.0, 29450.00),
(2, 2, 16750.0, 35820.00);

-- 14. Categoria
INSERT OR IGNORE INTO Categoria (IDCategoria, NombreCategoria, Descripcion) VALUES
(1, 'Computadoras', 'Equipos de escritorio, portátiles y servidores'),
(2, 'Redes', 'Routers, switches, firewalls y puntos de acceso'),
(3, 'Celulares', 'Teléfonos inteligentes, tabletas y accesorios móviles'),
(4, 'Periféricos', 'Monitores, impresoras, escáneres y fuentes UPS');

-- 15. Marca
INSERT OR IGNORE INTO Marca (IDMarca, NombreMarca, Descripcion) VALUES
(1, 'HP', 'Hewlett-Packard Enterprise y consumo'),
(2, 'Dell', 'Dell Technologies'),
(3, 'Cisco', 'Cisco Systems equipamiento de red'),
(4, 'Samsung', 'Samsung Electronics');

-- 16. Condicion
INSERT OR IGNORE INTO Condicion (IDCondicion, NombreCondicion, Descripcion) VALUES
(1, 'Funcional', 'Equipo enciende y opera dentro de parámetros aceptables'),
(2, 'Reacondicionable', 'Equipo con fallas reparables de hardware o software'),
(3, 'Reciclable', 'Equipo no funcional aprovechable para recuperación de materiales'),
(4, 'Desecho', 'Equipo obsoleto o con componentes peligrosos para disposición final');

-- 17. Lote
INSERT OR IGNORE INTO Lote (IDLote, CodigoLote, FechaRegistro) VALUES
(1, 'LOTE-001', '2026-11-28'),
(2, 'LOTE-002', '2026-12-06');

-- 18. Tratamiento
INSERT OR IGNORE INTO Tratamiento (IDTratamiento, NombreTratamiento, FechaTratamiento, Descripcion) VALUES
(1, 'Limpieza y Borrado Seguro', '2026-12-03', 'Borrado certificado NIST 800-88 y limpieza física'),
(2, 'Reacondicionamiento', '2026-12-04', 'Cambio de pantalla LCD y teclado original'),
(3, 'Desensamble y Reciclaje', '2026-12-05', 'Separación de tarjetas PCB, cobre y aluminio'),
(4, 'Neutralización y Disposición', '2026-12-04', 'Encapsulado de celda de litio para relleno seguro');

-- 19. Dispositivo (30 dispositivos reales SN-1 a SN-30 con PesoKg de Grupo1)
INSERT OR IGNORE INTO Dispositivo (IDDispositivo, NumeroSerie, Clasificacion, PesoKg, IDCategoria, IDMarca, IDCondicion, IDLote, IDCentro, IDUsuario, IDTratamiento, IDResultado, FechaRegistro) VALUES
(1, 'sn-1', 'reutilizable', 3.250, 1, 1, 1, 1, 3, 1, 1, 1, '2026-11-28 09:00:00'),
(2, 'sn-2', 'reacondicionable', 4.100, 1, 2, 2, 1, 2, 1, 2, 1, '2026-11-28 09:15:00'),
(3, 'sn-3', 'reciclable', 2.450, 2, 3, 3, 1, 2, 1, 3, 1, '2026-11-28 09:30:00'),
(4, 'sn-4', 'disposición final', 1.850, 3, 4, 4, 1, 2, 1, 4, 1, '2026-11-28 09:45:00'),
(5, 'sn-5', 'pendiente evaluación', 4.450, 1, 1, 1, 1, 3, 1, NULL, 1, '2026-11-29 10:00:00'),
(6, 'sn-6', 'pendiente evaluación', 5.100, 2, 2, 2, 1, 2, 1, NULL, 1, '2026-11-29 10:15:00'),
(7, 'sn-7', 'pendiente evaluación', 1.200, 3, 3, 3, 1, 1, 1, NULL, 1, '2026-11-29 10:30:00'),
(8, 'sn-8', 'pendiente evaluación', 1.850, 4, 4, 4, 1, 3, 1, NULL, 1, '2026-11-29 10:45:00'),
(9, 'sn-9', 'pendiente evaluación', 2.500, 1, 1, 1, 1, 2, 1, NULL, 1, '2026-11-30 09:00:00'),
(10, 'sn-10', 'pendiente evaluación', 3.150, 2, 2, 2, 1, 1, 1, NULL, 1, '2026-11-30 09:20:00'),
(11, 'sn-11', 'pendiente evaluación', 3.800, 3, 3, 3, 1, 3, 1, NULL, 1, '2026-11-30 09:40:00'),
(12, 'sn-12', 'pendiente evaluación', 4.450, 4, 4, 4, 1, 2, 1, NULL, 1, '2026-12-01 11:00:00'),
(13, 'sn-13', 'pendiente evaluación', 5.100, 1, 1, 1, 1, 1, 1, NULL, 1, '2026-12-01 11:20:00'),
(14, 'sn-14', 'pendiente evaluación', 1.200, 2, 2, 2, 1, 3, 1, NULL, 1, '2026-12-01 11:40:00'),
(15, 'sn-15', 'reciclable', 1.850, 3, 3, 3, 1, 2, 1, NULL, 1, '2026-12-02 08:30:00'),
(16, 'sn-16', 'disposición final', 2.500, 4, 4, 4, 2, 1, 3, NULL, 2, '2026-12-06 09:00:00'),
(17, 'sn-17', 'reutilizable', 3.150, 1, 1, 1, 2, 3, 3, NULL, 2, '2026-12-06 09:20:00'),
(18, 'sn-18', 'reacondicionable', 3.800, 2, 2, 2, 2, 2, 3, NULL, 2, '2026-12-06 09:40:00'),
(19, 'sn-19', 'reciclable', 4.450, 3, 3, 3, 2, 1, 3, NULL, 2, '2026-12-07 10:00:00'),
(20, 'sn-20', 'disposición final', 5.100, 4, 4, 4, 2, 3, 3, NULL, 2, '2026-12-07 10:20:00'),
(21, 'sn-21', 'reutilizable', 1.200, 1, 1, 1, 2, 2, 3, NULL, 2, '2026-12-07 10:40:00'),
(22, 'sn-22', 'reacondicionable', 1.850, 2, 2, 2, 2, 1, 3, NULL, 2, '2026-12-08 09:15:00'),
(23, 'sn-23', 'reciclable', 2.500, 3, 3, 3, 2, 3, 3, NULL, 2, '2026-12-08 09:30:00'),
(24, 'sn-24', 'disposición final', 3.150, 4, 4, 4, 2, 2, 3, NULL, 2, '2026-12-08 09:45:00'),
(25, 'sn-25', 'reutilizable', 3.800, 1, 1, 1, 2, 1, 3, NULL, 2, '2026-12-09 10:00:00'),
(26, 'sn-26', 'reacondicionable', 4.450, 2, 2, 2, 2, 3, 3, NULL, 2, '2026-12-09 10:20:00'),
(27, 'sn-27', 'reciclable', 5.100, 3, 3, 3, 2, 2, 3, NULL, 2, '2026-12-10 11:00:00'),
(28, 'sn-28', 'disposición final', 1.200, 4, 4, 4, 2, 1, 3, NULL, 2, '2026-12-10 11:20:00'),
(29, 'sn-29', 'reutilizable', 1.850, 1, 1, 1, 2, 3, 3, NULL, 2, '2026-12-11 14:00:00'),
(30, 'sn-30', 'reacondicionable', 2.500, 2, 2, 2, 2, 2, 3, NULL, 2, '2026-12-11 14:30:00');

-- 20. Estado (Historial trazable completo para SN-1..SN-4 y etapas para SN-5..SN-30)
INSERT OR IGNORE INTO Estado (IDHistorial, IDDispositivo, FechaCreacion, Estado) VALUES
(1, 1, '2026-11-28 09:00:00', 'Registrado'),
(2, 1, '2026-11-30 10:00:00', 'En Evaluación'),
(3, 1, '2026-12-01 11:00:00', 'Evaluado'),
(4, 1, '2026-12-03 14:00:00', 'En Tratamiento'),
(5, 1, '2026-12-05 16:00:00', 'Cerrado - Donado'),
(6, 2, '2026-11-28 09:15:00', 'Registrado'),
(7, 2, '2026-11-30 10:30:00', 'En Evaluación'),
(8, 2, '2026-12-02 12:00:00', 'Evaluado'),
(9, 2, '2026-12-04 15:00:00', 'En Tratamiento'),
(10, 2, '2026-12-07 17:00:00', 'Cerrado - Reacondicionado'),
(11, 3, '2026-11-28 09:30:00', 'Registrado'),
(12, 3, '2026-12-01 09:00:00', 'En Evaluación'),
(13, 3, '2026-12-03 10:00:00', 'Evaluado'),
(14, 3, '2026-12-05 11:30:00', 'En Tratamiento'),
(15, 3, '2026-12-08 15:00:00', 'Cerrado - Reciclado'),
(16, 4, '2026-11-28 09:45:00', 'Registrado'),
(17, 4, '2026-12-01 09:30:00', 'En Evaluación'),
(18, 4, '2026-12-02 11:00:00', 'Evaluado'),
(19, 4, '2026-12-04 13:00:00', 'En Tratamiento'),
(20, 4, '2026-12-09 16:30:00', 'Cerrado - Disposición Final'),
(21, 5, '2026-12-06 09:00:00', 'Registrado'),
(22, 6, '2026-12-06 09:10:00', 'Registrado'),
(23, 7, '2026-12-06 09:20:00', 'Registrado'),
(24, 8, '2026-12-06 09:30:00', 'Registrado'),
(25, 9, '2026-12-06 09:40:00', 'Registrado'),
(26, 10, '2026-12-06 09:50:00', 'Registrado'),
(27, 11, '2026-12-06 10:00:00', 'Registrado'),
(28, 12, '2026-12-06 10:10:00', 'Registrado'),
(29, 13, '2026-12-06 10:20:00', 'Registrado'),
(30, 14, '2026-12-06 10:30:00', 'Registrado'),
(31, 15, '2026-12-09 09:00:00', 'En Evaluación'),
(32, 16, '2026-12-09 09:15:00', 'En Evaluación'),
(33, 17, '2026-12-09 09:30:00', 'En Evaluación'),
(34, 18, '2026-12-09 09:45:00', 'En Evaluación'),
(35, 19, '2026-12-09 10:00:00', 'En Evaluación'),
(36, 20, '2026-12-09 10:15:00', 'En Evaluación'),
(37, 21, '2026-12-09 10:30:00', 'En Evaluación'),
(38, 22, '2026-12-09 10:45:00', 'En Evaluación'),
(39, 23, '2026-12-11 10:00:00', 'Evaluado'),
(40, 24, '2026-12-11 10:15:00', 'Evaluado'),
(41, 25, '2026-12-11 10:30:00', 'Evaluado'),
(42, 26, '2026-12-11 10:45:00', 'Evaluado'),
(43, 27, '2026-12-11 11:00:00', 'Evaluado'),
(44, 28, '2026-12-11 11:15:00', 'Evaluado'),
(45, 29, '2026-12-11 14:30:00', 'Evaluado'),
(46, 30, '2026-12-11 15:00:00', 'Evaluado');

-- 21. Solicitud (Quito)
INSERT OR IGNORE INTO Solicitud (IDSolicitud, IDUsuario, IDCentro, FechaCreacion, Estado) VALUES
(1, 3, 1, '2026-11-27 08:00:00', 'Completada'),
(2, 3, 2, '2026-12-02 10:30:00', 'Completada'),
(3, 3, 1, '2026-12-10 09:15:00', 'En Proceso');

-- 22. Movimiento
INSERT OR IGNORE INTO Movimiento (IDMovimiento, IDSolicitud, Fecha, Tipo) VALUES
(1, 1, '2026-11-28 09:00:00', 'Recolección'),
(2, 1, '2026-11-29 14:30:00', 'Recepción'),
(3, 2, '2026-12-03 08:30:00', 'Transferencia'),
(4, 2, '2026-12-03 15:00:00', 'Recepción'),
(5, 2, '2026-12-04 10:00:00', 'Transferencia'),
(6, 3, '2026-12-11 08:45:00', 'Recolección');

-- 23. Recoleccion (Quito, Ecuador)
INSERT OR IGNORE INTO Recoleccion (IDRecoleccion, IDMovimiento, FechaProgramada, FechaEfectiva, DireccionRecoleccion, NombreTransportista, Observaciones) VALUES
(1, 1, '2026-11-27', '2026-11-28', 'Av. República E7-123, Quito', 'TransEco Logística S.A.', 'Retiro de lote corporativo sin novedades'),
(2, 6, '2026-12-11', NULL, 'Av. Amazonas N34-120, Quito', 'TransEco Logística S.A.', 'Retiro programado de equipos informáticos en curso');

-- 24. Recepcion
INSERT OR IGNORE INTO Recepcion (IDRecepcion, IDMovimiento, FechaRecepcion) VALUES
(1, 2, '2026-11-29 14:30:00'),
(2, 4, '2026-12-03 15:00:00');

-- 25. EvaluacionTecnica (12 evaluaciones técnicas reales de Grupo1)
INSERT OR IGNORE INTO EvaluacionTecnica (IDEvaluacion, IDUsuario, IDDispositivo, Fecha, Diagnostico, CostoEstimado) VALUES
(1, 2, 1, '2026-12-01', 'Equipo operativo al 100%, requiere borrado seguro de disco', 12.50),
(2, 2, 2, '2026-12-02', 'Pantalla fisurada y teclado desgastado; placa base sana', 48.00),
(3, 4, 3, '2026-12-03', 'Fuente de poder y puertos dañados; chasis y cobre recuperables', 0.00),
(4, 4, 4, '2026-12-02', 'Batería de litio inflamada con fuga química; residuo peligroso', 25.00),
(5, 2, 23, '2026-12-11', 'Router operativo, requiere actualización de firmware', 8.00),
(6, 2, 24, '2026-12-11', 'Monitor con daño en backlight, recuperable en piezas', 5.00),
(7, 2, 25, '2026-12-11', 'Equipo funcional con desgaste menor de carcasa', 10.00),
(8, 4, 26, '2026-12-11', 'Portátil con disco SSD dañado, reemplazable', 35.00),
(9, 4, 27, '2026-12-11', 'Switch con placa quemada; reciclaje de tarjetas electrónicas', 0.00),
(10, 4, 28, '2026-12-11', 'Batería degradada y placa sulfatada; disposición controlada', 18.00),
(11, 2, 29, '2026-12-11', 'Equipo de escritorio funcional tras limpieza interna', 15.00),
(12, 2, 30, '2026-12-11', 'Impresora con fusor dañado; apta para reacondicionamiento', 42.00);

-- 26. Evidencia (6 evidencias S3 de Grupo1)
INSERT OR IGNORE INTO Evidencia (IDEvidencia, IDEvaluacion, RutaURL_S3, Tipo) VALUES
(1, 1, 's3://ecoraee-evidencias/eval-001/foto-frontal.jpg', 'Foto'),
(2, 1, 's3://ecoraee-evidencias/eval-001/cert-borrado.pdf', 'Certificado'),
(3, 2, 's3://ecoraee-evidencias/eval-002/foto-pantalla.jpg', 'Foto'),
(4, 3, 's3://ecoraee-evidencias/eval-003/foto-placa.jpg', 'Foto'),
(5, 4, 's3://ecoraee-evidencias/eval-004/foto-bateria.jpg', 'Foto'),
(6, 4, 's3://ecoraee-evidencias/eval-004/informe-peligroso.pdf', 'Documento');

-- 27. Inventario (26 dispositivos activos SN-5 a SN-30 distribuidos en plantas de Quito)
INSERT OR IGNORE INTO Inventario (IDInventario, IDCentro, IDDispositivo, Estante_Pasillo, FechaIngreso) VALUES
(1, 3, 5, 'P2-E6', '2026-12-07 09:00:00'),
(2, 2, 6, 'P3-E1', '2026-12-07 09:05:00'),
(3, 1, 7, 'P4-E2', '2026-12-07 09:10:00'),
(4, 3, 8, 'P1-E3', '2026-12-07 09:15:00'),
(5, 2, 9, 'P2-E4', '2026-12-07 09:20:00'),
(6, 1, 10, 'P3-E5', '2026-12-07 09:25:00'),
(7, 3, 11, 'P4-E6', '2026-12-07 09:30:00'),
(8, 2, 12, 'P1-E1', '2026-12-07 09:35:00'),
(9, 1, 13, 'P2-E2', '2026-12-07 09:40:00'),
(10, 3, 14, 'P3-E3', '2026-12-07 09:45:00'),
(11, 2, 15, 'P4-E4', '2026-12-07 09:50:00'),
(12, 1, 16, 'P1-E5', '2026-12-07 09:55:00'),
(13, 3, 17, 'P2-E6', '2026-12-07 10:00:00'),
(14, 2, 18, 'P3-E1', '2026-12-07 10:05:00'),
(15, 1, 19, 'P4-E2', '2026-12-07 10:10:00'),
(16, 3, 20, 'P1-E3', '2026-12-07 10:15:00'),
(17, 2, 21, 'P2-E4', '2026-12-07 10:20:00'),
(18, 1, 22, 'P3-E5', '2026-12-07 10:25:00'),
(19, 3, 23, 'P4-E6', '2026-12-07 10:30:00'),
(20, 2, 24, 'P1-E1', '2026-12-07 10:35:00'),
(21, 1, 25, 'P2-E2', '2026-12-07 10:40:00'),
(22, 3, 26, 'P3-E3', '2026-12-07 10:45:00'),
(23, 2, 27, 'P4-E4', '2026-12-07 10:50:00'),
(24, 1, 28, 'P1-E5', '2026-12-07 10:55:00'),
(25, 3, 29, 'P2-E6', '2026-12-07 11:00:00'),
(26, 2, 30, 'P3-E1', '2026-12-07 11:05:00'),
(27, 1, NULL, 'P5-E1', '2026-12-10 09:00:00'),
(28, 2, NULL, 'P5-E2', '2026-12-10 09:05:00'),
(29, 3, NULL, 'P5-E3', '2026-12-10 09:10:00');

-- 28. Alerta (Quito)
INSERT OR IGNORE INTO Alerta (IDAlerta, IDInventario, Nombre, Tipo, FechaCreacion, Activa) VALUES
(1, 2, 'Capacidad al 70% en Planta Sur', 'Capacidad', '2026-12-11 09:00:00', 1),
(2, 3, 'Lote LOTE-001 con equipos sin evaluar en Planta Norte', 'Retraso', '2026-12-12 10:30:00', 1),
(3, 5, 'Residuo peligroso SN-4 requiere protocolo de seguridad', 'Seguridad', '2026-12-08 14:15:00', 0);

-- 29. Indicador (Quito)
INSERT OR IGNORE INTO Indicador (IDIndicador, IDInventario, Nombre, Tipo, Valor) VALUES
(1, 3, 'Tasa de Trazabilidad Cerrada (%)', 'Trazabilidad', 13.33),
(2, 3, 'Ocupación de Bodega Planta Norte (%)', 'Capacidad', 42.50),
(3, 2, 'Ocupación de Bodega Planta Sur (%)', 'Capacidad', 68.20),
(4, 2, 'Peso Recuperado Mensual (kg)', 'Ambiental', 92.65);
