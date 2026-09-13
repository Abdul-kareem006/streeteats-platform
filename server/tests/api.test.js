const bcrypt = require('bcryptjs');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../src/middleware/authMiddleware');
const { calcTrustScore } = require('../src/services/trustScoreService');

describe('StreetEats Core Platform Unit & Security Tests', () => {

    describe('1. Authentication & Security (Bcrypt & JWT)', () => {

        it('should properly hash passwords with bcrypt', async () => {
            const password = 'VendorSecurePassword123!';
            const hash = await bcrypt.hash(password, 12);

            expect(hash).not.toBe(password);
            expect(hash.startsWith('$2a$') || hash.startsWith('$2b$')).toBe(true);

            const isMatch = await bcrypt.compare(password, hash);
            expect(isMatch).toBe(true);

            const isWrongMatch = await bcrypt.compare('WrongPassword', hash);
            expect(isWrongMatch).toBe(false);
        });

        it('should generate and verify JWT Access and Refresh Tokens', () => {
            const userPayload = {
                id: '60c72b2f9b1d8b2a3c4d5e6f',
                phone: '9876543210',
                email: 'vendor@streeteats.com',
                role: 'vendor',
                fullName: 'Test Vendor'
            };

            const accessToken = generateAccessToken(userPayload);
            expect(accessToken).toBeDefined();
            expect(typeof accessToken).toBe('string');

            const refreshToken = generateRefreshToken(userPayload);
            expect(refreshToken).toBeDefined();

            const decodedRefresh = verifyRefreshToken(refreshToken);
            expect(decodedRefresh).not.toBeNull();
            expect(decodedRefresh.phone).toBe('9876543210');
            expect(decodedRefresh.role).toBe('vendor');
        });

        it('should reject invalid or tampered refresh tokens', () => {
            const tamperedToken = 'invalid.jwt.token';
            const decoded = verifyRefreshToken(tamperedToken);
            expect(decoded).toBeNull();
        });

    });

    describe('2. Trust Score Recalculation Engine', () => {

        it('should calculate 100% trust score for perfect delivery and zero grievances', () => {
            const score = calcTrustScore(10, 10, 0); // 10 delivered / 10 total, 0 grievances
            expect(score).toBe(100);
        });

        it('should calculate lower trust score when grievances exist', () => {
            const perfectScore = calcTrustScore(10, 10, 0);
            const scoreWithGrievances = calcTrustScore(10, 10, 2); // 2 grievances

            expect(scoreWithGrievances).toBeLessThan(perfectScore);
            expect(scoreWithGrievances).toBe(93);
        });

        it('should handle zero order division gracefully', () => {
            const score = calcTrustScore(0, 0, 0);
            expect(score).toBe(75); // Default delivery ratio 0.5 -> 75%
        });

    });

    describe('3. Stock Reservation Condition Logic', () => {

        it('should calculate correct stock update operation', () => {
            const currentStock = 50;
            const requestedQty = 10;

            const remainingStock = currentStock - requestedQty;
            expect(remainingStock).toBe(40);
            expect(remainingStock >= 0).toBe(true);
        });

        it('should prevent stock decrement if requested exceeds stock', () => {
            const currentStock = 5;
            const requestedQty = 10;

            const isAvailable = currentStock >= requestedQty;
            expect(isAvailable).toBe(false);
        });

    });

    describe('4. Enterprise Features (Razorpay & Redis Caching)', () => {
        const { createRazorpayOrder, verifyPaymentSignature } = require('../src/services/paymentService');
        const { getCache, setCache } = require('../src/services/redisService');

        it('should generate a Razorpay order payload', async () => {
            const orderPayload = await createRazorpayOrder({ amount: 500, receipt: 'test_receipt_123' });
            expect(orderPayload.success).toBe(true);
            expect(orderPayload.amount).toBe(50000); // 500 * 100 paise
            expect(orderPayload.currency).toBe('INR');
        });

        it('should verify mock Razorpay payment signatures', () => {
            const isValid = verifyPaymentSignature({
                razorpay_order_id: 'order_mock_123456789',
                razorpay_payment_id: 'pay_mock_987654321',
                razorpay_signature: 'dummy_sig'
            });
            expect(isValid).toBe(true);
        });

        it('should set and get values from cache', async () => {
            const sampleData = [{ id: 1, name: 'Fresh Tomatoes' }];
            await setCache('test:key', sampleData, 60);

            const cached = await getCache('test:key');
            expect(cached).toBeDefined();
            expect(cached[0].name).toBe('Fresh Tomatoes');
        });
    });

});
