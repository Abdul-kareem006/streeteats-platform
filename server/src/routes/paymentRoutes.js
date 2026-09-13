const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { createRazorpayOrder, verifyPaymentSignature } = require('../services/paymentService');
const { auditMiddleware } = require('../middleware/auditLogger');

const router = express.Router();

router.use(authenticateToken);

/**
 * POST /api/payments/create-order: Initialize Razorpay Payment Order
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
 * POST /api/payments/verify-signature: Verify Razorpay Payment Signature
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
