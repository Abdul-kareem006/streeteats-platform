const express = require('express');
const { getFrequentlyBoughtTogether, getTopSuppliers, getSuggestedProducts } = require('../services/recommendationService');
const { getCache, setCache } = require('../services/redisService');

const router = express.Router();

/**
 * @openapi
 * /api/recommendations/frequently-bought-together:
 *   get:
 *     tags: [Recommendations]
 *     summary: Get items frequently ordered alongside a target item
 *     security: []
 *     parameters:
 *       - in: query
 *         name: itemId
 *         schema: { type: string }
 *     responses:
 *       200: { description: Recommended co-occurring items }
 */
router.get('/frequently-bought-together', async (req, res) => {
    try {
        const { itemId } = req.query;
        const cacheKey = `cache:recommendations:frequently_bought:${itemId || 'none'}`;
        const cached = await getCache(cacheKey);
        if (cached) return res.json({ items: cached, cached: true });

        const items = await getFrequentlyBoughtTogether(itemId);
        await setCache(cacheKey, items, 180);
        res.json({ items, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/recommendations/top-suppliers:
 *   get:
 *     tags: [Recommendations]
 *     summary: Get top-ranked suppliers by trust and delivery matrix
 *     security: []
 *     responses:
 *       200: { description: Top suppliers list }
 */
router.get('/top-suppliers', async (req, res) => {
    try {
        const cacheKey = 'cache:recommendations:top_suppliers';
        const cached = await getCache(cacheKey);
        if (cached) return res.json({ suppliers: cached, cached: true });

        const suppliers = await getTopSuppliers();
        await setCache(cacheKey, suppliers, 120);
        res.json({ suppliers, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/recommendations/suggested-products:
 *   get:
 *     tags: [Recommendations]
 *     summary: Get personalized product suggestions for a vendor
 *     security: []
 *     parameters:
 *       - in: query
 *         name: vendorPhone
 *         schema: { type: string }
 *     responses:
 *       200: { description: Suggested products }
 */
router.get('/suggested-products', async (req, res) => {
    try {
        const { vendorPhone } = req.query;
        const cacheKey = `cache:recommendations:suggested:${vendorPhone || 'all'}`;
        const cached = await getCache(cacheKey);
        if (cached) return res.json({ items: cached, cached: true });

        const items = await getSuggestedProducts(vendorPhone);
        await setCache(cacheKey, items, 180);
        res.json({ items, cached: false });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
