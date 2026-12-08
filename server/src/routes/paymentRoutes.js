const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { createRazorpayOrder, verifyPaymentSignature } = require('../services/paymentService');
const { auditMiddleware } = require('../middleware/auditLogger');

const router = express.Router();

router.use(authenticateToken);

/**
 * @openapi
 * /api/payments/create-order:
 *   post:
 *     tags: [Payments]
 *     summary: Initialize a Razorpay payment order
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount: { type: number, example: 500 }
 *               receipt: { type: string, example: "receipt_123" }
 *     responses:
 *       200: { description: Razorpay order details }
 *       400: { description: Invalid payment amount }
 */
router.post('/create-order', async (req, res) => {
    try {
        const { amount, receipt } = req.body;
        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Valid payment amount in INR is required' });
        }

        const razorpayOrder = await createRazorpayOrder({ amount, receipt });
        res.json(razorpayOrder);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/payments/verify-signature:
 *   post:
 *     tags: [Payments]
 *     summary: Verify Razorpay HMAC SHA256 payment signature
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               razorpay_order_id: { type: string }
 *               razorpay_payment_id: { type: string }
 *               razorpay_signature: { type: string }
 *     responses:
 *       200: { description: Payment signature verified }
 *       400: { description: Invalid Razorpay payment signature }
 */
router.post('/verify-signature', auditMiddleware('RAZORPAY_PAYMENT_VERIFY'), async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const isValid = verifyPaymentSignature({
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        });

        if (isValid) {
            res.json({ success: true, message: 'Payment signature verified successfully', paymentId: razorpay_payment_id });
        } else {
            res.status(400).json({ success: false, error: 'Invalid Razorpay payment signature' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
