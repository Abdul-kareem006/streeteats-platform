const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { validateBody, createOrderSchema } = require('../middleware/validateMiddleware');
const { placeOrderService, updateOrderStatusService, cancelOrderService } = require('../services/orderService');

const router = express.Router();

router.use(authenticateToken);

/**
 * POST /api/orders: Create new order (Vendor only)
 */
router.post('/', authorizeRoles('vendor', 'admin'), validateBody(createOrderSchema), async (req, res) => {
    try {
        const result = await placeOrderService({
            vendorUser: req.user,
            items: req.body.items,
            paymentMethod: req.body.paymentMethod
        });
        res.status(201).json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

/**
 * PATCH /api/orders/:id/status: Supplier updates order status
 */
router.patch('/:id/status', authorizeRoles('supplier', 'admin'), async (req, res) => {
    try {
        const { status } = req.body;
        const result = await updateOrderStatusService({
            orderId: req.params.id,
            status,
            user: req.user
        });
        res.json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

/**
 * PATCH /api/orders/:id/cancel: Vendor cancels pending order
 */
router.patch('/:id/cancel', authorizeRoles('vendor', 'admin'), async (req, res) => {
    try {
        const result = await cancelOrderService({
            orderId: req.params.id,
            user: req.user
        });
        res.json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

module.exports = router;
