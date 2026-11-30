const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

async function verificarToken(req, res, next) {
    try {
        const autorizacion = req.headers.authorization;

        if (!autorizacion || !autorizacion.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Debes iniciar sesión.'
            });
        }

        const token = autorizacion.split(' ')[1];

        const datosToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const { data: guardia, error } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, activo, rol')
            .eq('id', datosToken.id)
            .maybeSingle();

        if (error) throw error;

        if (!guardia || !guardia.activo) {
            return res.status(401).json({
                error: 'La cuenta no está disponible.'
            });
        }

        req.guardia = {
            id: guardia.id,
            nombre: guardia.nombre_completo,
            email: guardia.email,
            rol: guardia.rol
        };

        next();

    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return res.status(401).json({
                error: 'La sesión no es válida o ha expirado.'
            });
        }

        console.error(
            'Error al verificar guardia:',
            error.message
        );

        return res.status(500).json({
            error: 'No fue posible verificar la sesión.'
        });
    }
}

module.exports = verificarToken;