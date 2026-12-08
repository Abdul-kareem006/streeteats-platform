const express = require('express');
const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { validateBody, addInventoryItemSchema } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticateToken);

/**
 * @openapi
 * /api/supplier/inventory/{phone}:
 *   get:
 *     tags: [Supplier]
 *     summary: Get supplier inventory items by phone number
 *     parameters:
 *       - in: path
 *         name: phone
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Supplier inventory items }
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
 * @openapi
 * /api/supplier/profile/{phone}:
 *   get:
 *     tags: [Supplier]
 *     summary: Get supplier profile by phone number
 *     parameters:
 *       - in: path
 *         name: phone
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Supplier profile }
 *       404: { description: Supplier not found }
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
 * @openapi
 * /api/supplier/inventory:
 *   get:
 *     tags: [Supplier]
 *     summary: Get authenticated supplier's own inventory
 *     responses:
 *       200: { description: Supplier inventory list }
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
 * @openapi
 * /api/supplier/inventory:
 *   post:
 *     tags: [Supplier]
 *     summary: Add a new item to supplier inventory
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [itemname, itemcost, todaysstock]
 *             properties:
 *               productId: { type: string }
 *               itemname: { type: string }
 *               itemcost: { type: number }
 *               todaysstock: { type: integer }
 *               minorder: { type: integer, default: 1 }
 *     responses:
 *       200: { description: Item added successfully }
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
 * @openapi
 * /api/supplier/inventory/{id}:
 *   delete:
 *     tags: [Supplier]
 *     summary: Delete an inventory item
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Item deleted successfully }
 *       403: { description: Forbidden }
 *       404: { description: Inventory item not found }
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
 * @openapi
 * /api/supplier/shop-status:
 *   post:
 *     tags: [Supplier]
 *     summary: Toggle supplier shop open/closed status
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: boolean }
 *     responses:
 *       200: { description: Shop status updated }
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
 * @openapi
 * /api/supplier/orders:
 *   get:
 *     tags: [Supplier]
 *     summary: List orders received by authenticated supplier
 *     responses:
 *       200: { description: Supplier orders }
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
 * @openapi
 * /api/supplier/profile:
 *   get:
 *     tags: [Supplier]
 *     summary: Get authenticated supplier profile and trust metrics
 *     responses:
 *       200: { description: Supplier profile }
 *       404: { description: Supplier not found }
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
