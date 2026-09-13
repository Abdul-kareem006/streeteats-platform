const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Configure CORS to only allow configured frontend origin with credentials
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || origin === CLIENT_URL || process.env.NODE_ENV !== 'production') {
            callback(null, true);
        } else {
            callback(new Error(`CORS blocked for origin: ${origin}`));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

// General Rate Limiter (200 requests per 15 mins in production, bypassed in dev)
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 200 : 10000,
    message: { error: 'Too many requests from this IP, please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV !== 'production'
});

// Strict Rate Limiter for Authentication endpoints (15 requests per 15 mins in production, bypassed in dev)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 15 : 1000,
    message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV !== 'production'
});

function applySecurityMiddleware(app) {
    // 1. Helmet HTTP Headers Security
    app.use(helmet({
        contentSecurityPolicy: false, // Allows flexible asset loading in dev
        crossOriginResourcePolicy: { policy: 'cross-origin' }
    }));

    // 2. CORS Whitelisting
    app.use(cors(corsOptions));

    // 3. NoSQL Injection Prevention (Sanitize mongo query operators like $gt, $ne)
    app.use(mongoSanitize({
        replaceWith: '_'
    }));
}

module.exports = {
    corsOptions,
    apiLimiter,
    authLimiter,
    applySecurityMiddleware
};
