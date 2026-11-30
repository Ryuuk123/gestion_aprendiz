
const express = require('express');
const router = express.Router();

const { createClient } = require('@supabase/supabase-js');
const verificarToken = require('../middleware/verificarToken');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

// Consultar estadísticas principales del dashboard.
router.get('/', verificarToken, async (req, res) => {
    try {
        // 1. Contar el total de aprendices.
        const { count: totalAprendices, error: errorAprendices } =
            await supabase
                .from('aprendices')
                .select('*', { count: 'exact', head: true });

        if (errorAprendices) throw errorAprendices;

        // 2. Contar aprendices que están dentro del SENA.
        const { count: aprendicesDentro, error: errorDentro } =
            await supabase
                .from('aprendices')
                .select('*', { count: 'exact', head: true })
                .eq('estado', 'dentro');

        if (errorDentro) throw errorDentro;

        // 3. Obtener el inicio y final del día en Colombia.
        const ahora = new Date();

        const fechaColombia = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Bogota',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(ahora);

        const inicioDia = new Date(
            `${fechaColombia}T00:00:00-05:00`
        ).toISOString();

        const inicioDiaSiguiente = new Date(
            new Date(`${fechaColombia}T00:00:00-05:00`).getTime()
            + 24 * 60 * 60 * 1000
        ).toISOString();

        // 4. Contar ingresos del día.
        const { count: ingresosHoy, error: errorIngresos } =
            await supabase
                .from('movimientos')
                .select('*', { count: 'exact', head: true })
                .eq('tipo', 'ingreso')
                .gte('registrado_en', inicioDia)
                .lt('registrado_en', inicioDiaSiguiente);

        if (errorIngresos) throw errorIngresos;

        // 5. Contar salidas del día.
        const { count: salidasHoy, error: errorSalidas } =
            await supabase
                .from('movimientos')
                .select('*', { count: 'exact', head: true })
                .eq('tipo', 'salida')
                .gte('registrado_en', inicioDia)
                .lt('registrado_en', inicioDiaSiguiente);

        if (errorSalidas) throw errorSalidas;

        // 6. Consultar los últimos 10 movimientos.
        const { data: ultimosMovimientos, error: errorMovimientos } =
            await supabase
                .from('movimientos')
                .select(`
                    id,
                    tipo,
                    aprendiz_nombre,
                    aprendiz_apellido,
                    aprendiz_documento,
                    aprendiz_jornada,
                    guardia_nombre,
                    registrado_en
                `)
                .order('registrado_en', { ascending: false })
                .limit(10);

        if (errorMovimientos) throw errorMovimientos;

        // 7. Enviar estadísticas.
        return res.json({
            fecha: fechaColombia,
            estadisticas: {
                total_aprendices: totalAprendices ?? 0,
                aprendices_dentro: aprendicesDentro ?? 0,
                ingresos_hoy: ingresosHoy ?? 0,
                salidas_hoy: salidasHoy ?? 0
            },
            ultimos_movimientos: ultimosMovimientos
        });

    } catch (error) {
        console.error('Error al consultar dashboard:', error.message);

        return res.status(500).json({
            error: 'No fue posible consultar las estadísticas del dashboard.'
        });
    }
});

module.exports = router;
