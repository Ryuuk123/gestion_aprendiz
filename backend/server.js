
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;

if (
    !process.env.SUPABASE_URL ||
    !process.env.SUPABASE_SECRET_KEY ||
    !process.env.JWT_SECRET
) {
    throw new Error('Faltan variables de entorno en el archivo .env');
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

app.use(helmet());

const origenesPermitidos = [
    'http://localhost:5500',
    'http://127.0.0.1:5500',
    'https://gestion-aprendiz.netlify.app'
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || origenesPermitidos.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Origen no permitido por CORS'));
        }
    }
}));

app.use(express.json({ limit: '20kb' }));

app.use('/api/aprendices', require('./routes/aprendices'));
app.use('/api/movimientos', require('./routes/movimientos'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/guardias', require('./routes/guardias'));
app.use('/api/formaciones', require('./routes/formaciones'));

app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: 'draft-7',
    legacyHeaders: false
}));

// Limitar intentos de registro e inicio de sesión.
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: {
        error: 'Demasiados intentos. Intenta nuevamente mÃ¡s tarde.'
    }
});

// Crear un token de sesión.
function crearToken(guardia) {
    return jwt.sign(
        {
            id: guardia.id,
            nombre: guardia.nombre_completo,
            email: guardia.email
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || '8h'
        }
    );
}

// Proteger las rutas que requieren sesión.
function verificarToken(req, res, next) {
    const autorizacion = req.headers.authorization;

    if (!autorizacion || !autorizacion.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Debes iniciar sesión.'
        });
    }

    const token = autorizacion.split(' ')[1];

    try {
        req.guardia = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({
            error: 'La sesión no es válida o ha expirado.'
        });
    }
}

// Ruta principal.
app.get('/', (req, res) => {
    res.json({
        mensaje: 'Sistema de Control SENA',
        estado: 'Servidor funcionando correctamente'
    });
});

// Comprobar conexiÃ³n con Supabase.
app.get('/api/estado', async (req, res) => {
    try {
        const { error } = await supabase
            .from('guardias')
            .select('id')
            .limit(1);

        if (error) throw error;

        res.json({
            servidor: 'Conectado',
            supabase: 'Conectado',
            base_de_datos: 'Accesible'
        });
    } catch (error) {
        console.error('Error de conexiÃ³n:', error.message);

        res.status(500).json({
            servidor: 'Funcionando',
            supabase: 'Error de conexiÃ³n',
            detalle: error.message
        });
    }
});

// REGISTRO DE GUARDIAS.
app.post('/api/auth/registro', authLimiter, async (req, res) => {
    try {
        const {
            nombre_completo,
            email,
            password,
            confirmar_password
        } = req.body;

        if (
            typeof nombre_completo !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            typeof confirmar_password !== 'string'
        ) {
            return res.status(400).json({
                error: 'Todos los campos son obligatorios.'
            });
        }

        const nombre = nombre_completo.trim();
        const correo = email.trim().toLowerCase();

        if (
            nombre.length < 3 ||
            nombre.length > 150 ||
            !/^[\p{L}\s]+$/u.test(nombre)
        ) {
            return res.status(400).json({
                error: 'El nombre solo debe contener letras y espacios.'
            });
        }

        if (
            correo.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
            (correo.match(/@/g) || []).length !== 1
        ) {
            return res.status(400).json({
                error: 'Ingresa un correo electrónico vÃ¡lido.'
            });
        }

        if (
            password.length < 8 ||
            !/[A-Z]/.test(password) ||
            !/[0-9]/.test(password) ||
            !/[^A-Za-z0-9]/.test(password)
        ) {
            return res.status(400).json({
                error: 'La contraseña debe tener mínimo 8 caracteres, una mayúscula, un número y un carácter especial.'
            });
        }

        if (password !== confirmar_password) {
            return res.status(400).json({
                error: 'Las contraseñas no coinciden.'
            });
        }

        const passwordHash = await argon2.hash(password, {
            type: argon2.argon2id
        });

        const { data, error } = await supabase
            .from('guardias')
            .insert([{
                nombre_completo: nombre,
                email: correo,
                password_hash: passwordHash
                // El rol se asigna automÃ¡ticamente como guardia.
            }])
            .select('id, nombre_completo, email, rol')
            .single();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    error: 'Ya existe una cuenta con ese correo.'
                });
            }

            throw error;
        }

        const token = crearToken(data);

        return res.status(201).json({
            mensaje: 'Cuenta creada correctamente.',
            guardia: data,
            token
        });

    } catch (error) {
        console.error('Error en registro:', error.message);

        return res.status(500).json({
            error: 'No fue posible registrar la cuenta.'
        });
    }
});

// INICIO DE SESIÃ“N.
app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return res.status(400).json({
                error: 'Correo y contraseña son obligatorios.'
            });
        }

        const correo = email.trim().toLowerCase();

        const { data: guardia, error } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, password_hash, activo, rol')
            .eq('email', correo)
            .maybeSingle();

        if (error) throw error;

        if (!guardia || !guardia.activo) {
            return res.status(401).json({
                error: 'Correo o contraseña incorrectos.'
            });
        }

        const contrasenaValida = await argon2.verify(
            guardia.password_hash,
            password
        );

        if (!contrasenaValida) {
            return res.status(401).json({
                error: 'Correo o contraseña incorrectos.'
            });
        }

        const token = crearToken(guardia);

        return res.json({
            mensaje: 'Inicio de sesión exitoso.',
            guardia: {
                id: guardia.id,
                nombre_completo: guardia.nombre_completo,
                email: guardia.email,
                rol: guardia.rol
            },
            token
        });

    } catch (error) {
        console.error('Error en login:', error.message);

        return res.status(500).json({
            error: 'No fue posible iniciar sesión.'
        });
    }
});

// CONSULTAR LA SESIÃ“N DEL GUARDIA AUTENTICADO.
app.get('/api/auth/sesion', verificarToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('guardias')
            .select('id, nombre_completo, email, activo, rol')
            .eq('id', req.guardia.id)
            .maybeSingle();

        if (error) throw error;

        if (!data || !data.activo) {
            return res.status(401).json({
                error: 'La cuenta no estÃ¡ disponible.'
            });
        }

        return res.json({
            autenticado: true,
            guardia: data
        });

    } catch (error) {
        console.error('Error al verificar sesión:', error.message);

        return res.status(500).json({
            error: 'No fue posible verificar la sesión.'
        });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor iniciado en el puerto ${PORT}`);
});

