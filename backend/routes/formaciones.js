const express = require('express');
const router = express.Router();

const verificarToken = require('../middleware/verificarToken');
const { FORMACIONES } = require('../data/formaciones');

// Consultar el catálogo de formaciones.
router.get('/', verificarToken, (req, res) => {
    return res.json({
        total: FORMACIONES.length,
        formaciones: FORMACIONES
    });
});

module.exports = router;
