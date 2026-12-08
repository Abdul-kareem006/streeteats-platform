const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { validateBody, createOrderSchema } = require('../middleware/validateMiddleware');
const { placeOrderService, updateOrderStatusService, cancelOrderService } = require('../services/orderService');

const router = express.Router();

router.use(authenticateToken);

/**
 * @openapi
 * /api/orders:
 *   post:
 *     tags: [Orders]
 *     summary: Place a new B2B order (splits by supplier atomically)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               paymentMethod: { type: string, default: "Cash on Delivery" }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [_id, name, price, quantity, supplierPhone, supplierName]
 *                   properties:
 *                     _id: { type: string }
 *                     name: { type: string }
 *                     price: { type: number }
 *                     quantity: { type: integer }
 *                     supplierPhone: { type: string }
 *                     supplierName: { type: string }
 *     responses:
 *       201: { description: Order placed successfully }
 *       400: { description: Validation or stock error }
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
 * @openapi
 * /api/orders/{id}/status:
 *   patch:
 *     tags: [Orders]
 *     summary: Update order status (accepted, packed, delivered, rejected)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [accepted, packed, delivered, rejected] }
 *     responses:
 *       200: { description: Order status updated }
 *       400: { description: Invalid status or unauthorized }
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
 * @openapi
 * /api/orders/{id}/cancel:
 *   patch:
 *     tags: [Orders]
 *     summary: Cancel a pending order and restore inventory stock
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Order cancelled and stock restored }
 *       400: { description: Order cannot be cancelled }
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
