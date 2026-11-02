const express = require('express');
const router = express.Router();
const db = require('../db/database');

// Obtener todos los catálogos en una sola petición para optimizar el frontend
router.get('/all', (req, res) => {
  try {
    const roles = db.all('SELECT * FROM Rol ORDER BY NombreRol');
    const organizaciones = db.all('SELECT * FROM Organizacion ORDER BY NombreEmpresa');
    const usuarios = db.all(`
      SELECT u.IDUsuario, u.Nombre, u.Correo, r.NombreRol, o.NombreEmpresa
      FROM Usuario u
      JOIN Rol r ON u.IDRol = r.IDRol
      JOIN Organizacion o ON u.IDOrganizacion = o.IDOrganizacion
      ORDER BY u.Nombre
    `);
    const categorias = db.all('SELECT * FROM Categoria ORDER BY NombreCategoria');
    const marcas = db.all('SELECT * FROM Marca ORDER BY NombreMarca');
    const condiciones = db.all('SELECT * FROM Condicion ORDER BY NombreCondicion');
    const lotes = db.all('SELECT * FROM Lote ORDER BY CodigoLote');
    const tratamientos = db.all('SELECT * FROM Tratamiento ORDER BY NombreTratamiento');
    const tiposCentro = db.all('SELECT * FROM TipoCentro ORDER BY Nombre');
    const ubicaciones = db.all('SELECT * FROM Ubicacion ORDER BY Nombre');
    const capacidades = db.all('SELECT * FROM Capacidad ORDER BY Capacidad');
    const destinos = db.all('SELECT * FROM Destino ORDER BY Nombre');
    const centros = db.all(`
      SELECT c.IDCentro, c.Nombre, c.Direccion, tc.Nombre as TipoCentro, u.Nombre as Ubicacion, cap.Capacidad
      FROM Centro c
      LEFT JOIN TipoCentro tc ON c.IDTipoCentro = tc.IDTipoCentro
      LEFT JOIN Ubicacion u ON c.IDUbicacion = u.IDUbicacion
      LEFT JOIN Capacidad cap ON c.IDCapacidad = cap.IDCapacidad
      ORDER BY c.Nombre
    `);

    res.json({
      success: true,
      data: {
        roles,
        organizaciones,
        usuarios,
        categorias,
        marcas,
        condiciones,
        lotes,
        tratamientos,
        tiposCentro,
        ubicaciones,
        capacidades,
        destinos,
        centros
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoints individuales
router.get('/roles', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Rol') }));
router.get('/organizaciones', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Organizacion') }));
router.get('/usuarios', (req, res) => res.json({ success: true, data: db.all('SELECT IDUsuario, Nombre, Correo FROM Usuario') }));
router.get('/categorias', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Categoria') }));
router.get('/marcas', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Marca') }));
router.get('/condiciones', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Condicion') }));
router.get('/lotes', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Lote') }));
router.get('/tratamientos', (req, res) => res.json({ success: true, data: db.all('SELECT * FROM Tratamiento') }));

module.exports = router;

