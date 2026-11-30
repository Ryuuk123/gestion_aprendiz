
const express = require('express');
const router = express.Router();

const { createClient } = require('@supabase/supabase-js');

const verificarToken = require('../middleware/verificarToken');
const verificarAdmin = require('../middleware/verificarAdmin');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

// 1. Consultar todos los guardias.
router.get('/', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, activo, rol, creado_en')
            .order('creado_en', { ascending: false });

        if (error) throw error;

        return res.json({
            total: data.length,
            guardias: data
        });

    } catch (error) {
        console.error('Error al consultar guardias:', error.message);

        return res.status(500).json({
            error: 'No fue posible consultar los guardias.'
        });
    }
});

// 2. Buscar un guardia por correo.
router.get('/buscar/:email', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const email = req.params.email.trim().toLowerCase();

        if (
            !email ||
            email.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return res.status(400).json({
                error: 'El correo electrónico no es válido.'
            });
        }

        const { data, error } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, activo, rol, creado_en')
            .eq('email', email)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: 'No se encontró ningún guardia con ese correo.'
            });
        }

        return res.json({
            guardia: data
        });

    } catch (error) {
        console.error('Error al buscar guardia:', error.message);

        return res.status(500).json({
            error: 'No fue posible buscar el guardia.'
        });
    }
});

// 3. Activar o desactivar una cuenta.
router.patch('/:id/estado', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { activo } = req.body;
        const { id } = req.params;

        if (typeof activo !== 'boolean') {
            return res.status(400).json({
                error: 'Debes indicar si la cuenta estará activa o inactiva.'
            });
        }

        if (id === req.guardia.id && activo === false) {
            return res.status(400).json({
                error: 'No puedes desactivar tu propia cuenta.'
            });
        }

        const { data: guardia, error: errorConsulta } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, activo, rol')
            .eq('id', id)
            .maybeSingle();

        if (errorConsulta) throw errorConsulta;

        if (!guardia) {
            return res.status(404).json({
                error: 'No se encontró el guardia.'
            });
        }

        if (guardia.rol === 'administrador' && activo === false) {
            return res.status(400).json({
                error: 'No se puede desactivar una cuenta administradora desde este módulo.'
            });
        }

        const { data, error } = await supabase
            .from('guardias')
            .update({ activo })
            .eq('id', id)
            .select('id, nombre_completo, email, activo, rol')
            .single();

        if (error) throw error;

        return res.json({
            mensaje: activo
                ? 'Cuenta activada correctamente.'
                : 'Cuenta desactivada correctamente.',
            guardia: data
        });

    } catch (error) {
        console.error('Error al cambiar estado:', error.message);

        return res.status(500).json({
            error: 'No fue posible cambiar el estado de la cuenta.'
        });
    }
});

module.exports = router;
