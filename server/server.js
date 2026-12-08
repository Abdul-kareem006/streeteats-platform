require('dotenv').config();
const express = require('express');
const http = require('http');
const cookieParser = require('cookie-parser');
const path = require('path');

const { connectDB } = require('./src/config/db');
const { applySecurityMiddleware, apiLimiter } = require('./src/config/security');
const { httpLogger } = require('./src/middleware/auditLogger');
const { initSocket } = require('./src/services/socketService');
const { setupSwagger } = require('./src/config/swagger');

// Route Modules
const authRoutes = require('./src/routes/authRoutes');
const vendorRoutes = require('./src/routes/vendorRoutes');
const supplierRoutes = require('./src/routes/supplierRoutes');
const catalogRoutes = require('./src/routes/catalogRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const grievanceRoutes = require('./src/routes/grievanceRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const recommendationRoutes = require('./src/routes/recommendationRoutes');
const shippingRoutes = require('./src/routes/shippingRoutes');
const { initEventBus } = require('./src/services/eventBusService');
const { registerEventConsumers } = require('./src/services/eventConsumers');

const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

// Middleware Pipeline
applySecurityMiddleware(app);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(httpLogger);

// Mount Swagger API Documentation
setupSwagger(app);

// Global API Rate Limiter
app.use('/api', apiLimiter);

// Serve uploads with magic byte MIME detection & inline view support
const fs = require('fs');
app.get('/uploads/:filename', (req, res, next) => {
    const filePath = path.join(__dirname, 'uploads', req.params.filename);
    if (!fs.existsSync(filePath)) return next();

    try {
        const fd = fs.openSync(filePath, 'r');
        const buffer = Buffer.alloc(12);
        fs.readSync(fd, buffer, 0, 12, 0);
        fs.closeSync(fd);

        const hex = buffer.toString('hex');
        const str = buffer.toString('utf8');

        if (hex.startsWith('25504446')) {
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', 'inline');
        } else if (hex.startsWith('ffd8ff')) {
            res.setHeader('Content-Type', 'image/jpeg');
            res.setHeader('Content-Disposition', 'inline');
        } else if (hex.startsWith('89504e47')) {
            res.setHeader('Content-Type', 'image/png');
            res.setHeader('Content-Disposition', 'inline');
        } else if (hex.startsWith('47494638')) {
            res.setHeader('Content-Type', 'image/gif');
            res.setHeader('Content-Disposition', 'inline');
        } else if (str.includes('WEBP')) {
            res.setHeader('Content-Type', 'image/webp');
            res.setHeader('Content-Disposition', 'inline');
        }
    } catch (err) {
        // Fallback
    }
    next();
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/supplier', supplierRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/grievance', grievanceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/shipping-charge', shippingRoutes);

// Mount Legacy / Shared Route Fallbacks for compatibility
app.use('/api', catalogRoutes);

// Backward compatibility legacy auth endpoints mapped to new auth handlers
app.post('/api/register', (req, res, next) => {
    req.url = '/register/vendor';
    authRoutes(req, res, next);
});
app.post('/api/vendor/login', (req, res, next) => {
    req.body.role = 'vendor';
    req.url = '/login';
    authRoutes(req, res, next);
});
app.post('/api/supplier/register', (req, res, next) => {
    req.url = '/register/supplier';
    authRoutes(req, res, next);
});
app.post('/api/supplier/login', (req, res, next) => {
    req.body.role = 'supplier';
    req.url = '/login';
    authRoutes(req, res, next);
});
app.post('/api/admin/login', (req, res, next) => {
    req.body.role = 'admin';
    req.url = '/login';
    authRoutes(req, res, next);
});

// Production Static Asset Serving
if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '../client/dist')));
    app.get('*', (req, res) => {
        res.sendFile(path.resolve(__dirname, '../client/dist', 'index.html'));
    });
}

// Global 404 Handler
app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global Error Handling Middleware
app.use((err, req, res, next) => {
    console.error('🔥 Server Error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

const PORT = process.env.PORT || 5000;

connectDB().then(async () => {
    await initEventBus({ autoReconnect: true });
    await registerEventConsumers();
    server.listen(PORT, () => {
        console.log(`🚀 StreetEats Platform API & WebSocket Server running at http://localhost:${PORT}`);
    });
});
