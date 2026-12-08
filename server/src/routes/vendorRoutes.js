const express = require('express');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Enforce Vendor authentication for all routes in this module
router.use(authenticateToken);
router.use(authorizeRoles('vendor', 'admin'));

/**
 * @openapi
 * /api/vendor/profile:
 *   get:
 *     tags: [Vendor]
 *     summary: Get authenticated vendor profile
 *     responses:
 *       200: { description: Vendor profile }
 *       404: { description: Vendor profile not found }
 */
router.get('/profile', async (req, res) => {
    try {
        const db = getDB();
        const vendor = await db.collection('vendors').findOne(
            { phone: req.user.phone },
            { projection: { password: 0 } }
        );
        if (!vendor) return res.status(404).json({ error: 'Vendor profile not found' });
        res.json({ vendor });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/vendor/orders:
 *   get:
 *     tags: [Vendor]
 *     summary: List orders placed by the authenticated vendor
 *     responses:
 *       200: { description: Array of vendor orders }
 */
router.get('/orders', async (req, res) => {
    try {
        const db = getDB();
        const orders = await db.collection('orders')
            .find({ vendorPhone: req.user.phone })
            .sort({ createdAt: -1 })
            .toArray();
        res.json({ orders });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/vendor/stats:
 *   get:
 *     tags: [Vendor]
 *     summary: Get vendor order statistics and spend insights
 *     responses:
 *       200: { description: Total orders, total spent, and suppliers used }
 */
router.get('/stats', async (req, res) => {
    try {
        const db = getDB();
        const orders = await db.collection('orders').find({ vendorPhone: req.user.phone }).toArray();
        const totalOrders = orders.length;
        const totalSpent = orders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
        const suppliersUsed = new Set(orders.map(o => o.supplierPhone)).size;

        res.json({ totalOrders, totalSpent, suppliersUsed });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
