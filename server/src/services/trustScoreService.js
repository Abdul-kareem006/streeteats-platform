const { getDB } = require('../config/db');

/**
 * Calculates raw trust score percentage based on performance parameters.
 */
function calcTrustScore(completedOrders, totalOrders, grievanceCount) {
    const deliveryRate = totalOrders > 0 ? (completedOrders / totalOrders) : 0.5;
    const ratingScore = Math.max(0, 1 - grievanceCount * 0.05);
    const grievanceScore = Math.max(0, 1 - grievanceCount * 0.1);
    const raw = (deliveryRate * 0.5 + ratingScore * 0.3 + grievanceScore * 0.2) * 100;
    return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * Recalculates supplier trust score on WRITE event and persists to supplier document in DB.
 */
async function updateSupplierTrustScore(supplierPhone) {
    try {
        const db = getDB();
        const supplier = await db.collection('suppliers').findOne({ phone: supplierPhone });
        if (!supplier) return null;

        const completedOrders = await db.collection('orders').countDocuments({ supplierPhone, status: 'delivered' });
        const totalOrders = await db.collection('orders').countDocuments({ supplierPhone });
        const grievanceCount = await db.collection('grievances').countDocuments({ supplierShop: supplier.shopname });

        const trustScore = calcTrustScore(completedOrders, totalOrders, grievanceCount);

        await db.collection('suppliers').updateOne(
            { phone: supplierPhone },
            {
                $set: {
                    trustScore,
                    completedOrders,
                    totalOrders,
                    grievanceCount,
                    trustUpdatedAt: new Date()
                }
            }
        );

        // If socket service is active, emit live update event
        try {
            const socketService = require('./socketService');
            socketService.emitToSupplier(supplierPhone, 'trust_score:updated', {
                supplierPhone,
                trustScore,
                completedOrders,
                totalOrders,
                grievanceCount
            });
        } catch (e) {
            // Socket emission optional during tests
        }

        return { supplierPhone, trustScore, completedOrders, totalOrders, grievanceCount };
    } catch (err) {
        console.error(`❌ Failed to update trust score for supplier ${supplierPhone}:`, err.message);
        throw err;
    }
}

module.exports = {
    calcTrustScore,
    updateSupplierTrustScore
};
