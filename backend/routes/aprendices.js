
const express = require('express');
const router = express.Router();

const { createClient } = require('@supabase/supabase-js');
const verificarToken = require('../middleware/verificarToken');
const verificarAdmin = require('../middleware/verificarAdmin');
const { FORMACIONES } = require('../data/formaciones');

// Quitar tildes y pasar a minúsculas para comparar textos.
function sinTildes(texto) {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

// Buscar la formación en el catálogo y devolver su nombre oficial.
function buscarFormacion(valor) {
    if (typeof valor !== 'string') {
        return null;
    }

    const buscado = sinTildes(valor.trim());

    return FORMACIONES.find(f => sinTildes(f) === buscado) || null;
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

// Normalizar y validar jornadas.
function normalizarJornada(jornada) {
    if (typeof jornada !== 'string') {
        return null;
    }

    const valor = jornada.trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    const jornadasPermitidas = {
        manana: 'Mañana',
        tarde: 'Tarde',
        noche: 'Noche'
    };

    return jornadasPermitidas[valor] || null;
}

// Validar los datos recibidos.
function validarDatos(datos) {
    const { nombre, apellido, documento, jornada, programa_formacion } = datos;

    if (
        typeof nombre !== 'string' ||
        typeof apellido !== 'string' ||
        typeof documento !== 'string' ||
        typeof jornada !== 'string' ||
        typeof programa_formacion !== 'string'
    ) {
        return {
            valido: false,
            mensaje: 'Todos los campos son obligatorios y deben ser texto.'
        };
    }

    if (
        !nombre.trim() ||
        !apellido.trim() ||
        !documento.trim() ||
        !programa_formacion.trim()
    ) {
        return {
            valido: false,
            mensaje: 'Todos los campos son obligatorios.'
        };
    }

    if (
        nombre.trim().length > 100 ||
        apellido.trim().length > 100 ||
        documento.trim().length > 30 ||
        programa_formacion.trim().length > 150
    ) {
        return {
            valido: false,
            mensaje: 'Uno o varios campos superan la longitud permitida.'
        };
    }

    const formacionValida = buscarFormacion(programa_formacion);

    if (!formacionValida) {
        return {
            valido: false,
            mensaje: 'Selecciona una formación de la lista.'
        };
    }
    const jornadaValida = normalizarJornada(jornada);

    if (!jornadaValida) {
        return {
            valido: false,
            mensaje: 'La jornada debe ser Mañana, Tarde o Noche.'
        };
    }

    return {
        valido: true,
        datos: {
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            documento: documento.trim(),
            jornada: jornadaValida,
            programa_formacion: formacionValida
        }
    };
}

// 1. Registrar un aprendiz.
router.post('/', verificarToken, async (req, res) => {
    try {
        const validacion = validarDatos(req.body);

        if (!validacion.valido) {
            return res.status(400).json({
                error: validacion.mensaje
            });
        }

        const normalizarNombre = valor => String(valor ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();

        const { data: existentes, error: errorConsulta } = await supabase
            .from('aprendices')
            .select('nombre, apellido');

        if (errorConsulta) throw errorConsulta;

        const nombreNuevo = normalizarNombre(validacion.datos.nombre);
        const apellidoNuevo = normalizarNombre(validacion.datos.apellido);

        const duplicado = existentes.some(aprendiz =>
            normalizarNombre(aprendiz.nombre) === nombreNuevo &&
            normalizarNombre(aprendiz.apellido) === apellidoNuevo
        );

        if (duplicado) {
            return res.status(409).json({
                error: 'Ya existe un aprendiz registrado con ese nombre y apellido.'
            });
        }

        const { data, error } = await supabase
            .from('aprendices')
            .insert([validacion.datos])
            .select()
            .single();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    error: 'Ya existe un aprendiz con ese documento.'
                });
            }

            throw error;
        }

        return res.status(201).json({
            mensaje: 'Aprendiz registrado correctamente.',
            aprendiz: data
        });

    } catch (error) {
        console.error('Error al registrar aprendiz:', error.message);

        return res.status(500).json({
            error: 'No fue posible registrar el aprendiz.'
        });
    }
});

// 2. Consultar todos los aprendices.
router.get('/', verificarToken, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('aprendices')
            .select('*')
            .order('creado_en', { ascending: false });

        if (error) throw error;

        return res.json({
            total: data.length,
            aprendices: data
        });

    } catch (error) {
        console.error('Error al consultar aprendices:', error.message);

        return res.status(500).json({
            error: 'No fue posible consultar los aprendices.'
        });
    }
});

// 3. Consultar un aprendiz por documento.
router.get('/:documento', verificarToken, async (req, res) => {
    try {
        const documento = req.params.documento.trim();

        const { data, error } = await supabase
            .from('aprendices')
            .select('*')
            .eq('documento', documento)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: 'Aprendiz no encontrado.'
            });
        }

        return res.json({
            aprendiz: data
        });

    } catch (error) {
        console.error('Error al buscar aprendiz:', error.message);

        return res.status(500).json({
            error: 'No fue posible buscar el aprendiz.'
        });
    }
});

// 4. Actualizar un aprendiz.
router.put('/:id', verificarToken, async (req, res) => {
    try {
        const validacion = validarDatos(req.body);

        if (!validacion.valido) {
            return res.status(400).json({
                error: validacion.mensaje
            });
        }

        const normalizarNombre = valor => String(valor ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();

        const { data: existentes, error: errorConsulta } = await supabase
            .from('aprendices')
            .select('id, nombre, apellido')
            .neq('id', req.params.id);

        if (errorConsulta) throw errorConsulta;

        const nombreActualizado = normalizarNombre(validacion.datos.nombre);
        const apellidoActualizado = normalizarNombre(validacion.datos.apellido);

        const duplicado = existentes.some(aprendiz =>
            normalizarNombre(aprendiz.nombre) === nombreActualizado &&
            normalizarNombre(aprendiz.apellido) === apellidoActualizado
        );

        if (duplicado) {
            return res.status(409).json({
                error: 'Ya existe otro aprendiz con ese nombre y apellido.'
            });
        }
        const { data, error } = await supabase
            .from('aprendices')
            .update(validacion.datos)
            .eq('id', req.params.id)
            .select()
            .maybeSingle();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    error: 'Ese documento ya pertenece a otro aprendiz.'
                });
            }

            throw error;
        }

        if (!data) {
            return res.status(404).json({
                error: 'Aprendiz no encontrado.'
            });
        }

        return res.json({
            mensaje: 'Aprendiz actualizado correctamente.',
            aprendiz: data
        });

    } catch (error) {
        console.error('Error al actualizar aprendiz:', error.message);

        return res.status(500).json({
            error: 'No fue posible actualizar el aprendiz.'
        });
    }
});

// 5. Eliminar un aprendiz.
router.delete('/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('aprendices')
            .delete()
            .eq('id', req.params.id)
            .select('id')
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: 'Aprendiz no encontrado.'
            });
        }

        return res.json({
            mensaje: 'Aprendiz eliminado correctamente.'
        });

    } catch (error) {
        console.error('Error al eliminar aprendiz:', error.message);

        return res.status(500).json({
            error: 'No fue posible eliminar el aprendiz.'
        });
    }
});

module.exports = router;


