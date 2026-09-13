const express = require('express');
const { calculateShippingCharge } = require('../services/shippingService');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

/**
 * POST /api/shipping-charge: Calculates distance & shipping charge using Google Routes API v2
 */
router.post('/calculate', async (req, res) => {
    try {
        const { origin, destination } = req.body;
        const result = await calculateShippingCharge(origin, destination);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
