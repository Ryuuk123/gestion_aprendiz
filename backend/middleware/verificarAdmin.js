
function verificarAdmin(req, res, next) {
    if (!req.guardia) {
        return res.status(401).json({
            error: 'Debes iniciar sesión.'
        });
    }

    if (req.guardia.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para realizar esta acción.'
        });
    }

    next();
}

module.exports = verificarAdmin;
