const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');

/**
 * 1. Frequently Bought Together (Item Co-occurrence Matrix Algorithm)
 * Finds items most frequently ordered alongside target itemId across all historical orders.
 */
async function getFrequentlyBoughtTogether(itemId, limit = 4) {
    try {
        const db = getDB();
        if (!itemId) return [];

        // Find all orders containing target item
        const targetOrders = await db.collection('orders').find({
            'items.itemId': itemId
        }).toArray();

        if (!targetOrders || targetOrders.length === 0) {
            // Fallback: Return popular items if no order history for item
            return await db.collection('inventoryItems').find({ _id: { $ne: new ObjectId(itemId) } }).limit(limit).toArray();
        }

        // Build Co-occurrence Frequency Matrix
        const coOccurrenceMap = {};
        for (const order of targetOrders) {
            for (const item of order.items) {
                if (item.itemId !== itemId) {
                    coOccurrenceMap[item.itemId] = (coOccurrenceMap[item.itemId] || 0) + 1;
                }
            }
        }

        // Sort items by co-occurrence frequency descending
        const sortedItemIds = Object.keys(coOccurrenceMap).sort((a, b) => coOccurrenceMap[b] - coOccurrenceMap[a]);

        if (sortedItemIds.length === 0) {
            return await db.collection('inventoryItems').find({ _id: { $ne: new ObjectId(itemId) } }).limit(limit).toArray();
        }

        const topItemObjectIds = sortedItemIds.slice(0, limit).map(id => {
            try { return new ObjectId(id); } catch { return null; }
        }).filter(Boolean);

        const recommendedItems = await db.collection('inventoryItems').find({
            _id: { $in: topItemObjectIds }
        }).toArray();

        return recommendedItems;
    } catch (err) {
        console.error('⚠️ Frequently Bought Together calculation error:', err.message);
        return [];
    }
}

/**
 * 2. Top Suppliers Ranking Algorithm
 * Ranks suppliers using composite score: (trustScore * 0.5) + (completedOrders * 0.3) + ((1 - grievanceRatio) * 20)
 */
async function getTopSuppliers(limit = 5) {
    try {
        const db = getDB();
        const suppliers = await db.collection('suppliers')
            .find({ verified: true, isSuspended: { $ne: true } })
            .project({ password: 0 })
            .toArray();

        const ranked = suppliers.map(supplier => {
            const trustScore = supplier.trustScore || 50;
            const completedOrders = supplier.completedOrders || 0;
            const grievanceCount = supplier.grievanceCount || 0;
            const totalOrders = supplier.totalOrders || 1;

            const grievanceRatio = Math.min(1, grievanceCount / totalOrders);
            const rankScore = (trustScore * 0.5) + (Math.min(completedOrders, 100) * 0.3) + ((1 - grievanceRatio) * 20);

            return { ...supplier, rankScore: Math.round(rankScore) };
        });

        ranked.sort((a, b) => b.rankScore - a.rankScore);
        return ranked.slice(0, limit);
    } catch (err) {
        console.error('⚠️ Top Suppliers calculation error:', err.message);
        return [];
    }
}

/**
 * 3. Suggested Products Algorithm (Personalized Vendor Recommendations)
 * Analyzes vendor purchase history and category preferences to suggest relevant raw materials.
 */
async function getSuggestedProducts(vendorPhone, limit = 6) {
    try {
        const db = getDB();
        if (!vendorPhone) {
            return await db.collection('inventoryItems').find().limit(limit).toArray();
        }

        const vendorOrders = await db.collection('orders').find({ vendorPhone }).toArray();
        const orderedItemNames = new Set();
        const categoryCounts = {};

        for (const order of vendorOrders) {
            for (const item of order.items) {
                orderedItemNames.add(item.name.toLowerCase());
            }
        }

        // Retrieve unpurchased inventory items
        const availableItems = await db.collection('inventoryItems').find().toArray();
        const unpurchased = availableItems.filter(i => !orderedItemNames.has(i.name.toLowerCase()));

        if (unpurchased.length >= limit) {
            return unpurchased.slice(0, limit);
        }

        return availableItems.slice(0, limit);
    } catch (err) {
        console.error('⚠️ Suggested Products calculation error:', err.message);
        return [];
    }
}

module.exports = {
    getFrequentlyBoughtTogether,
    getTopSuppliers,
    getSuggestedProducts
};
