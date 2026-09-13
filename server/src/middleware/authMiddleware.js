const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'streeteats_jwt_access_secret_super_secure_key_2026!';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'streeteats_jwt_refresh_secret_super_secure_key_2026!';

function generateAccessToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || '15m' });
}

function generateRefreshToken(payload) {
    return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || '7d' });
}

/**
 * Middleware: Verifies Bearer JWT Access Token from Authorization Header or Cookie
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const tokenFromHeader = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const tokenFromCookie = req.cookies ? req.cookies.accessToken : null;

    const token = tokenFromHeader || tokenFromCookie;

    if (!token) {
        return res.status(401).json({ error: 'Access token required. Please login.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ error: 'Access token expired', code: 'TOKEN_EXPIRED' });
            }
            return res.status(403).json({ error: 'Invalid or corrupted access token' });
        }
        req.user = user;
        next();
    });
}

/**
 * Middleware: Role-Based Access Control (RBAC)
 */
function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(401).json({ error: 'Unauthorized. User authentication missing.' });
        }
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ error: `Forbidden: Access restricted to roles [${allowedRoles.join(', ')}]` });
        }
        next();
    };
}

/**
 * Helper: Verifies Refresh Token
 */
function verifyRefreshToken(token) {
    try {
        return jwt.verify(token, JWT_REFRESH_SECRET);
    } catch (err) {
        return null;
    }
}

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    authenticateToken,
    authorizeRoles,
    verifyRefreshToken
};
