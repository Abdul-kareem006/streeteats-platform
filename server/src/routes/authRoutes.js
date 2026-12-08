const express = require('express');
const bcrypt = require('bcryptjs');
const { getDB } = require('../config/db');
const {
    generateAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
    authenticateToken
} = require('../middleware/authMiddleware');
const {
    validateBody,
    registerVendorSchema,
    registerSupplierSchema,
    loginSchema
} = require('../middleware/validateMiddleware');
const { authLimiter } = require('../config/security');

const { publishEvent } = require('../services/eventBusService');

const router = express.Router();

/**
 * @openapi
 * /api/auth/register/vendor:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new street food vendor
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email, phone, password, shopname, shoploc]
 *             properties:
 *               fullName: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string, example: "9876543210" }
 *               password: { type: string, minLength: 6 }
 *               shopname: { type: string }
 *               shoploc: { type: string }
 *               aadhar: { type: string }
 *               gst: { type: string }
 *     responses:
 *       201: { description: Vendor registered successfully }
 *       400: { description: Vendor already exists or validation error }
 */
router.post('/register/vendor', authLimiter, validateBody(registerVendorSchema), async (req, res) => {
    try {
        const db = getDB();
        const { fullName, email, phone, password, shopname, shoploc, aadhar, gst } = req.body;

        const existing = await db.collection('vendors').findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            return res.status(400).json({ error: 'Vendor already exists with this email or phone number' });
        }

        // Bcrypt Hash (Salt factor 12)
        const hashedPassword = await bcrypt.hash(password, 12);

        const vendor = {
            fullName,
            email,
            phone,
            password: hashedPassword,
            shopname,
            shoploc,
            aadhar: aadhar || '',
            gst: gst || '',
            verified: false,
            isActive: true,
            role: 'vendor',
            createdAt: new Date()
        };

        await db.collection('vendors').insertOne(vendor);

        // Publish registration event for async Welcome Email & Audit workers
        publishEvent('user.registered', {
            fullName,
            email,
            phone,
            role: 'vendor'
        }).catch(e => console.error('Event publish error:', e.message));

        res.status(201).json({ message: 'Vendor registered successfully. Awaiting admin verification.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/auth/register/supplier:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new raw material supplier
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email, phone, password, shopname, shoploc]
 *             properties:
 *               fullName: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string, example: "9876543211" }
 *               password: { type: string, minLength: 6 }
 *               shopname: { type: string }
 *               shoploc: { type: string }
 *               city: { type: string }
 *               area: { type: string }
 *               aadhar: { type: string }
 *               gst: { type: string }
 *     responses:
 *       201: { description: Supplier registered successfully }
 *       400: { description: Supplier already exists or validation error }
 */
router.post('/register/supplier', authLimiter, validateBody(registerSupplierSchema), async (req, res) => {
    try {
        const db = getDB();
        const { fullName, email, phone, password, shopname, shoploc, city, area, aadhar, gst } = req.body;

        const existing = await db.collection('suppliers').findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            return res.status(400).json({ error: 'Supplier already exists with this email or phone number' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const supplier = {
            fullName,
            email,
            phone,
            password: hashedPassword,
            shopname,
            shoploc,
            city: city || '',
            area: area || '',
            aadhar: aadhar || '',
            gst: gst || '',
            verified: true,
            shopStatus: true,
            isSuspended: false,
            role: 'supplier',
            trustScore: 50,
            completedOrders: 0,
            totalOrders: 0,
            grievanceCount: 0,
            createdAt: new Date()
        };

        await db.collection('suppliers').insertOne(supplier);

        publishEvent('user.registered', {
            fullName,
            email,
            phone,
            role: 'supplier'
        }).catch(e => console.error('Event publish error:', e.message));

        res.status(201).json({ message: 'Supplier registered successfully. Awaiting admin verification.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Authenticate vendor, supplier, or admin and issue JWT tokens
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, password]
 *             properties:
 *               userId: { type: string, example: "admin" }
 *               password: { type: string, example: "admin123" }
 *               role: { type: string, enum: [vendor, supplier, admin], example: "admin" }
 *     responses:
 *       200: { description: Login successful with accessToken and refreshToken }
 *       401: { description: Invalid credentials }
 *       403: { description: Account pending verification or suspended }
 */
router.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
    try {
        const db = getDB();
        const { userId, password, role } = req.body; // userId can be email or phone
        const expectedRole = role ? role.toLowerCase() : null;

        const ADMIN_ID = process.env.ADMIN_USER || 'admin';
        const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'admin123';

        let user = null;
        let userRole = null;

        if (expectedRole === 'admin') {
            if (userId === ADMIN_ID && password === ADMIN_PASS) {
                user = { _id: 'admin', fullName: 'System Admin', role: 'admin', userId: 'admin' };
                userRole = 'admin';
            } else {
                return res.status(401).json({ error: 'Invalid admin credentials' });
            }
        } else if (expectedRole === 'vendor') {
            const vendor = await db.collection('vendors').findOne({
                $or: [{ email: userId }, { phone: userId }]
            });

            if (vendor) {
                const isMatch = await bcrypt.compare(password, vendor.password);
                if (isMatch) {
                    if (!vendor.verified) {
                        return res.status(403).json({ error: 'Your vendor account is pending verification by admin.' });
                    }
                    if (vendor.isActive === false) {
                        return res.status(403).json({ error: 'Your vendor account has been suspended by admin.' });
                    }
                    user = vendor;
                    userRole = 'vendor';
                }
            }
        } else if (expectedRole === 'supplier') {
            const supplier = await db.collection('suppliers').findOne({
                $or: [{ email: userId }, { phone: userId }]
            });

            if (supplier) {
                const isMatch = await bcrypt.compare(password, supplier.password);
                if (isMatch) {
                    if (!supplier.verified) {
                        return res.status(403).json({ error: 'Your supplier account is pending verification by admin.' });
                    }
                    if (supplier.isSuspended) {
                        return res.status(403).json({ error: 'Your supplier account has been suspended by admin.' });
                    }
                    user = supplier;
                    userRole = 'supplier';
                }
            }
        } else {
            // Fallback for unspecified role: Check Admin -> Vendor -> Supplier
            if (userId === ADMIN_ID && password === ADMIN_PASS) {
                user = { _id: 'admin', fullName: 'System Admin', role: 'admin', userId: 'admin' };
                userRole = 'admin';
            } else {
                const vendor = await db.collection('vendors').findOne({ $or: [{ email: userId }, { phone: userId }] });
                if (vendor && (await bcrypt.compare(password, vendor.password))) {
                    if (!vendor.verified) return res.status(403).json({ error: 'Your vendor account is pending verification by admin.' });
                    if (vendor.isActive === false) return res.status(403).json({ error: 'Your vendor account has been suspended by admin.' });
                    user = vendor;
                    userRole = 'vendor';
                } else {
                    const supplier = await db.collection('suppliers').findOne({ $or: [{ email: userId }, { phone: userId }] });
                    if (supplier && (await bcrypt.compare(password, supplier.password))) {
                        if (!supplier.verified) return res.status(403).json({ error: 'Your supplier account is pending verification by admin.' });
                        if (supplier.isSuspended) return res.status(403).json({ error: 'Your supplier account has been suspended by admin.' });
                        user = supplier;
                        userRole = 'supplier';
                    }
                }
            }
        }

        if (!user) {
            return res.status(401).json({ error: `Invalid ${expectedRole ? expectedRole + ' ' : ''}credentials or user is not registered as a ${expectedRole || 'user'}` });
        }

        // Generate Tokens
        const tokenPayload = {
            id: user._id.toString(),
            phone: user.phone || user.userId || 'admin',
            email: user.email || '',
            role: userRole,
            fullName: user.fullName
        };

        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload);

        // Store refresh token in HTTP-Only Cookie
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        const { password: _, ...safeUser } = user;
        safeUser.role = userRole;

        res.json({
            message: 'Login successful',
            user: safeUser,
            accessToken,
            refreshToken
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Refresh short-lived JWT access token
 *     security: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200: { description: New accessToken issued }
 *       401: { description: Refresh token required }
 *       403: { description: Invalid or expired refresh token }
 */
router.post('/refresh', (req, res) => {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!refreshToken) {
        return res.status(401).json({ error: 'Refresh token required' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
        return res.status(403).json({ error: 'Invalid or expired refresh token. Please login again.' });
    }

    const newAccessToken = generateAccessToken({
        id: decoded.id,
        phone: decoded.phone,
        email: decoded.email,
        role: decoded.role,
        fullName: decoded.fullName
    });

    res.json({ accessToken: newAccessToken });
});

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Clear refresh token cookie and log out
 *     security: []
 *     responses:
 *       200: { description: Logged out successfully }
 */
router.post('/logout', (req, res) => {
    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out successfully' });
});

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get currently authenticated user profile
 *     responses:
 *       200: { description: Current user object }
 *       401: { description: Unauthorized }
 */
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const db = getDB();
        let user = null;

        if (req.user.role === 'admin') {
            user = { _id: 'admin', fullName: 'System Admin', role: 'admin', userId: 'admin' };
        } else if (req.user.role === 'vendor') {
            user = await db.collection('vendors').findOne({ phone: req.user.phone }, { projection: { password: 0 } });
        } else if (req.user.role === 'supplier') {
            user = await db.collection('suppliers').findOne({ phone: req.user.phone }, { projection: { password: 0 } });
        }

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        user.role = req.user.role;
        res.json({ user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
