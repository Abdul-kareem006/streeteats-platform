const express = require('express');
const { getFrequentlyBoughtTogether, getTopSuppliers, getSuggestedProducts } = require('../services/recommendationService');
const { getCache, setCache } = require('../services/redisService');

const router = express.Router();

/**
 * GET /api/recommendations/frequently-bought-together: Items commonly ordered with target item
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
 * GET /api/recommendations/top-suppliers: Top ranked suppliers by performance matrix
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
 * GET /api/recommendations/suggested-products: Personalized vendor ingredient recommendations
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
