const express = require('express');
const { calculateShippingCharge } = require('../services/shippingService');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

/**
 * @openapi
 * /api/shipping-charge/calculate:
 *   post:
 *     tags: [Shipping]
 *     summary: Calculate driving distance and shipping charge via Google Routes API v2
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [origin, destination]
 *             properties:
 *               origin: { type: string, example: "Charminar, Hyderabad" }
 *               destination: { type: string, example: "Madhapur, Hyderabad" }
 *     responses:
 *       200: { description: Calculated distance and shipping charge }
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
