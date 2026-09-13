const express = require('express');
const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { validateBody, addInventoryItemSchema } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticateToken);

/**
 * Get Supplier Inventory by Phone Number (Accessible to authenticated Vendors, Suppliers & Admins)
 */
router.get('/inventory/:phone', async (req, res) => {
    try {
        const db = getDB();
        const inventoryItems = await db.collection('inventoryItems')
            .find({ phone: req.params.phone })
            .sort({ name: 1 })
            .toArray();
        res.json({ success: true, inventoryItems });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * Get Supplier Profile by Phone Number (Accessible to authenticated Vendors, Suppliers & Admins)
 */
router.get('/profile/:phone', async (req, res) => {
    try {
        const db = getDB();
        const supplier = await db.collection('suppliers').findOne(
            { phone: req.params.phone },
            { projection: { password: 0 } }
        );
        if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
        res.json({ supplier });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Enforce Supplier & Admin roles for management endpoints
router.use(authorizeRoles('supplier', 'admin'));


/**
 * Get Own Supplier Inventory (IDOR protected using req.user.phone)
 */
router.get('/inventory', async (req, res) => {
    try {
        const db = getDB();
        const inventoryItems = await db.collection('inventoryItems')
            .find({ phone: req.user.phone })
            .sort({ createdAt: -1 })
            .toArray();
        res.json({ success: true, inventoryItems });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});


/**
 * Add Inventory Item
 */
router.post('/inventory', validateBody(addInventoryItemSchema), async (req, res) => {
    try {
        const db = getDB();
        const { productId, itemname, itemcost, todaysstock, minorder } = req.body;

        const supplier = await db.collection('suppliers').findOne({ phone: req.user.phone });
        if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

        const item = {
            phone: req.user.phone,
            shopname: supplier.shopname,
            gst: supplier.gst || '',
            productId: productId ? new ObjectId(productId) : null,
            name: itemname,
            price: Number(itemcost),
            stock: Number(todaysstock),
            minOrder: Number(minorder) || 1,
            createdAt: new Date()
        };

        const result = await db.collection('inventoryItems').insertOne(item);
        item._id = result.insertedId;

        res.json({ success: true, message: 'Item added successfully', item });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * Delete Inventory Item (IDOR protected: checks item.phone === req.user.phone)
 */
router.delete('/inventory/:id', async (req, res) => {
    try {
        const db = getDB();
        let objId;
        try { objId = new ObjectId(req.params.id); } catch { return res.status(400).json({ error: 'Invalid Item ID' }); }

        const item = await db.collection('inventoryItems').findOne({ _id: objId });
        if (!item) return res.status(404).json({ error: 'Inventory item not found' });

        if (req.user.role !== 'admin' && item.phone !== req.user.phone) {
            return res.status(403).json({ error: 'Forbidden: You do not own this inventory item' });
        }

        await db.collection('inventoryItems').deleteOne({ _id: objId });
        res.json({ success: true, message: 'Item deleted successfully' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * Toggle Shop Open/Closed Status
 */
router.post('/shop-status', async (req, res) => {
    try {
        const db = getDB();
        const { status } = req.body;
        const newStatus = Boolean(status);

        await db.collection('suppliers').updateOne(
            { phone: req.user.phone },
            { $set: { shopStatus: newStatus } }
        );

        res.json({ isShopOpen: newStatus, message: `Shop is now ${newStatus ? 'OPEN' : 'CLOSED'}` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Get Supplier Orders (IDOR protected)
 */
router.get('/orders', async (req, res) => {
    try {
        const db = getDB();
        const orders = await db.collection('orders')
            .find({ supplierPhone: req.user.phone })
            .sort({ createdAt: -1 })
            .toArray();
        res.json({ orders });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Get Supplier Profile & Trust Metrics
 */
router.get('/profile', async (req, res) => {
    try {
        const db = getDB();
        const supplier = await db.collection('suppliers').findOne(
            { phone: req.user.phone },
            { projection: { password: 0 } }
        );
        if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

        res.json({ supplier });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
