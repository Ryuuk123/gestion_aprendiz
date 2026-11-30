
const express = require('express');
const router = express.Router();

const { createClient } = require('@supabase/supabase-js');
const verificarToken = require('../middleware/verificarToken');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

// 1. Buscar aprendiz por documento.
router.get('/buscar/:documento', verificarToken, async (req, res) => {
    try {
        const documento = req.params.documento.trim();

        if (!documento || documento.length > 30) {
            return res.status(400).json({
                error: 'Documento no válido.'
            });
        }

        const { data, error } = await supabase
            .from('aprendices')
            .select(`
                id,
                nombre,
                apellido,
                documento,
                jornada,
                programa_formacion,
                estado
            `)
            .eq('documento', documento)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: 'No se encontró ningún aprendiz con ese documento.'
            });
        }

        return res.json({
            aprendiz: data,
            accion: data.estado === 'dentro' ? 'salida' : 'ingreso'
        });

    } catch (error) {
        console.error('Error al buscar aprendiz:', error.message);

        return res.status(500).json({
            error: 'No fue posible buscar el aprendiz.'
        });
    }
});

// 2. Registrar ingreso o salida.
router.post('/registrar', verificarToken, async (req, res) => {
    try {
        const { documento } = req.body;

        if (
            typeof documento !== 'string' ||
            !documento.trim() ||
            documento.trim().length > 30
        ) {
            return res.status(400).json({
                error: 'Debes proporcionar un documento válido.'
            });
        }

        const { data, error } = await supabase.rpc(
            'registrar_movimiento',
            {
                p_documento: documento.trim(),
                p_guardia_id: req.guardia.id
            }
        );

if (error) {
    console.error('Error de PostgreSQL:', error.message);

    if (error.code === 'P0002') {
        return res.status(404).json({
            error: 'No se encontró el aprendiz.'
        });
    }

    if (error.code === 'P0001') {
        return res.status(400).json({
            error: error.message
        });
    }

    throw error;
}

        return res.status(201).json({
            mensaje: 'Movimiento registrado correctamente.',
            movimiento_id: data
        });

    } catch (error) {
        console.error('Error al registrar movimiento:', error.message);

        return res.status(500).json({
            error: 'No fue posible registrar el movimiento.'
        });
    }
});



// 3. Consultar historial general con filtros y paginación.
router.get('/historial', verificarToken, async (req, res) => {
    try {
        const {
            documento,
            nombre,
            jornada,
            tipo,
            fecha_inicio,
            fecha_fin,
            pagina = '1',
            limite = '100'
        } = req.query;

        const numeroPagina = Number(pagina);
        const cantidad = Number(limite);

        if (
            !Number.isInteger(numeroPagina) ||
            numeroPagina < 1 ||
            !Number.isInteger(cantidad) ||
            cantidad < 1 ||
            cantidad > 100
        ) {
            return res.status(400).json({
                error: 'La página o el límite no son válidos.'
            });
        }

        if (tipo && !['ingreso', 'salida'].includes(tipo)) {
            return res.status(400).json({
                error: 'El tipo debe ser ingreso o salida.'
            });
        }

        if (
            jornada &&
            !['mañana', 'tarde', 'noche'].includes(
                jornada.toLowerCase()
            )
        ) {
            return res.status(400).json({
                error: 'La jornada debe ser mañana, tarde o noche.'
            });
        }

        if (
            fecha_inicio &&
            !/^\d{4}-\d{2}-\d{2}$/.test(fecha_inicio)
        ) {
            return res.status(400).json({
                error: 'La fecha inicial no es válida.'
            });
        }

        if (
            fecha_fin &&
            !/^\d{4}-\d{2}-\d{2}$/.test(fecha_fin)
        ) {
            return res.status(400).json({
                error: 'La fecha final no es válida.'
            });
        }

        if (fecha_inicio && fecha_fin && fecha_inicio > fecha_fin) {
            return res.status(400).json({
                error: 'La fecha inicial no puede ser posterior a la final.'
            });
        }

        const inicio = (numeroPagina - 1) * cantidad;
        const fin = inicio + cantidad - 1;

        let consulta = supabase
            .from('movimientos')
            .select(`
                id,
                tipo,
                aprendiz_nombre,
                aprendiz_apellido,
                aprendiz_documento,
                aprendiz_jornada,
                aprendiz_programa,
                guardia_nombre,
                guardia_email,
                registrado_en
            `, { count: 'exact' });

        if (documento) {
            consulta = consulta.ilike(
                'aprendiz_documento',
                `%${documento.trim()}%`
            );
        }

        if (nombre) {
            consulta = consulta.or(
                `aprendiz_nombre.ilike.%${nombre.trim()}%,aprendiz_apellido.ilike.%${nombre.trim()}%`
            );
        }

        if (jornada) {
            consulta = consulta.ilike(
                'aprendiz_jornada',
                jornada.trim()
            );
        }

        if (tipo) {
            consulta = consulta.eq('tipo', tipo);
        }

        if (fecha_inicio) {
            consulta = consulta.gte(
                'registrado_en',
                `${fecha_inicio}T00:00:00-05:00`
            );
        }

        if (fecha_fin) {
            consulta = consulta.lte(
                'registrado_en',
                `${fecha_fin}T23:59:59.999999-05:00`
            );
        }

        const { data, error, count } = await consulta
            .order('registrado_en', { ascending: false })
            .range(inicio, fin);

        if (error) throw error;

        return res.json({
            total: count,
            pagina: numeroPagina,
            limite: cantidad,
            total_paginas: Math.ceil(count / cantidad),
            movimientos: data
        });

    } catch (error) {
        console.error('Error al consultar historial:', error.message);

        return res.status(500).json({
            error: 'No fue posible consultar el historial.'
        });
    }
});


// 4. Consultar historial individual de un aprendiz.
router.get('/historial/:documento', verificarToken, async (req, res) => {
    try {
        const documento = req.params.documento.trim();

        if (!documento || documento.length > 30) {
            return res.status(400).json({
                error: 'Documento no válido.'
            });
        }

        const { data, error } = await supabase
            .from('movimientos')
            .select(`
                id,
                tipo,
                aprendiz_nombre,
                aprendiz_apellido,
                aprendiz_documento,
                aprendiz_jornada,
                aprendiz_programa,
                guardia_nombre,
                guardia_email,
                registrado_en
            `)
            .eq('aprendiz_documento', documento)
            .order('registrado_en', { ascending: false })
            .limit(100);

        if (error) throw error;

        return res.json({
            documento,
            total: data.length,
            movimientos: data
        });

    } catch (error) {
        console.error('Error al consultar historial individual:', error.message);

        return res.status(500).json({
            error: 'No fue posible consultar el historial del aprendiz.'
        });
    }
});

module.exports = router;
