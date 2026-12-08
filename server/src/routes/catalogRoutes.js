const express = require('express');
const { getDB } = require('../config/db');
const { getCache, setCache } = require('../services/redisService');

const router = express.Router();

/**
 * @openapi
 * /api/catalog/products:
 *   get:
 *     tags: [Catalog]
 *     summary: Search standardized master product catalog (Redis cached)
 *     security: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *     responses:
 *       200: { description: Product catalog list }
 */
router.get('/products', async (req, res) => {
    try {
        const { search, category } = req.query;
        const cacheKey = `cache:catalog:products:${search || 'all'}:${category || 'all'}`;

        const cached = await getCache(cacheKey);
        if (cached) {
            return res.json({ products: cached, cached: true });
        }

        const db = getDB();
        const filter = {};
        if (category) filter.category = category;
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { category: { $regex: search, $options: 'i' } }
            ];
        }

        const products = await db.collection('masterProducts')
            .find(filter)
            .sort({ name: 1 })
            .toArray();

        await setCache(cacheKey, products, 300); // Cache for 5 mins
        res.json({ products, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/catalog/categories:
 *   get:
 *     tags: [Catalog]
 *     summary: List distinct product categories (Redis cached)
 *     security: []
 *     responses:
 *       200: { description: List of category names }
 */
router.get('/categories', async (req, res) => {
    try {
        const cacheKey = 'cache:catalog:categories';
        const cached = await getCache(cacheKey);
        if (cached) return res.json({ categories: cached, cached: true });

        const db = getDB();
        const categories = await db.collection('masterProducts').distinct('category');
        await setCache(cacheKey, categories, 600);
        res.json({ categories, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/all-users:
 *   get:
 *     tags: [Catalog]
 *     summary: Directory of all verified, active suppliers (Redis cached)
 *     security: []
 *     responses:
 *       200: { description: Verified suppliers directory }
 */
router.get('/all-users', async (req, res) => {
    try {
        const cacheKey = 'cache:suppliers:directory';
        const cached = await getCache(cacheKey);
        if (cached) return res.json({ suppliers: cached, cached: true });

        const db = getDB();
        const suppliers = await db.collection('suppliers')
            .find({ verified: true, isSuspended: { $ne: true } })
            .project({ password: 0 })
            .sort({ trustScore: -1 })
            .toArray();

        await setCache(cacheKey, suppliers, 120); // Cache for 2 mins
        res.json({ suppliers, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * GET /api/supplier/profile/:phone: View individual supplier profile
 */
router.get('/supplier/profile/:phone', async (req, res) => {
    try {
        const db = getDB();
        const supplier = await db.collection('suppliers').findOne(
            { phone: req.params.phone },
            { projection: { password: 0 } }
        );
        if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
        res.json(supplier);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * GET /api/supplier/inventory/:phone: Get supplier menu/inventory
 */
router.get('/supplier/inventory/:phone', async (req, res) => {
    try {
        const db = getDB();
        const inventoryItems = await db.collection('inventoryItems')
            .find({ phone: req.params.phone })
            .toArray();
        res.json({ success: true, inventoryItems });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @openapi
 * /api/search/items:
 *   get:
 *     tags: [Catalog]
 *     summary: Global product search across non-suspended suppliers
 *     security: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *     responses:
 *       200: { description: Matching inventory items }
 */
router.get('/search/items', async (req, res) => {
    try {
        const db = getDB();
        const { q, category } = req.query;

        const suspendedSuppliers = await db.collection('suppliers').find({ isSuspended: true }).toArray();
        const suspendedPhones = suspendedSuppliers.map(s => s.phone);

        const filter = {};
        if (q) filter.name = { $regex: q, $options: 'i' };
        if (suspendedPhones.length > 0) filter.phone = { $nin: suspendedPhones };

        const items = await db.collection('inventoryItems')
            .find(filter)
            .sort({ price: 1 })
            .toArray();

        res.json({ items });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
