const express = require('express');
const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { auditMiddleware } = require('../middleware/auditLogger');

const router = express.Router();

router.use(authenticateToken);
router.use(authorizeRoles('admin'));

/**
 * Get unverified users
 */
router.get('/unverified-users', async (req, res) => {
    try {
        const db = getDB();
        const vendors = await db.collection('vendors').find({ verified: false }).project({ password: 0 }).toArray();
        const suppliers = await db.collection('suppliers').find({ verified: false }).project({ password: 0 }).toArray();
        res.json({ vendors, suppliers });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Verify user
 */
router.patch('/:userType/:id/verify', auditMiddleware('VERIFY_USER'), async (req, res) => {
    try {
        const db = getDB();
        const { userType, id } = req.params;
        const collection = userType === 'vendor' ? 'vendors' : 'suppliers';
        await db.collection(collection).updateOne({ _id: new ObjectId(id) }, { $set: { verified: true } });
        res.json({ message: `${userType} verified successfully` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Reject user
 */
router.delete('/reject-user/:userType/:id', auditMiddleware('REJECT_USER'), async (req, res) => {
    try {
        const db = getDB();
        const { userType, id } = req.params;
        const collection = userType === 'vendor' ? 'vendors' : 'suppliers';
        await db.collection(collection).deleteOne({ _id: new ObjectId(id) });
        res.json({ message: `${userType} rejected and removed` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Admin Stats
 */
router.get('/stats', async (req, res) => {
    try {
        const db = getDB();
        const totalOrders = await db.collection('orders').countDocuments();
        const totalVendors = await db.collection('vendors').countDocuments({ verified: true });
        const totalSuppliers = await db.collection('suppliers').countDocuments({ verified: true });
        const orders = await db.collection('orders').find().toArray();
        const totalRevenue = orders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
        const totalGrievances = await db.collection('grievances').countDocuments();
        res.json({ totalOrders, totalVendors, totalSuppliers, totalRevenue, totalGrievances });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Get all vendors
 */
router.get('/vendors', async (req, res) => {
    try {
        const db = getDB();
        const vendors = await db.collection('vendors').find().project({ password: 0 }).toArray();
        const enrichedVendors = await Promise.all(vendors.map(async (v) => {
            const ordersPlaced = await db.collection('orders').countDocuments({ vendorPhone: v.phone });
            return { ...v, ordersPlaced };
        }));
        res.json({ vendors: enrichedVendors });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Get all suppliers
 */
router.get('/suppliers', async (req, res) => {
    try {
        const db = getDB();
        const suppliers = await db.collection('suppliers').find().project({ password: 0 }).toArray();
        const enrichedSuppliers = await Promise.all(suppliers.map(async (s) => {
            const ordersCompleted = await db.collection('orders').countDocuments({ supplierPhone: s.phone, status: 'delivered' });
            return { ...s, ordersCompleted };
        }));
        res.json({ suppliers: enrichedSuppliers });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Get all orders
 */
router.get('/orders', async (req, res) => {
    try {
        const db = getDB();
        const orders = await db.collection('orders').find().sort({ createdAt: -1 }).toArray();
        res.json({ orders });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Suspend vendor
 */
router.patch('/vendor/:id/suspend', auditMiddleware('SUSPEND_VENDOR'), async (req, res) => {
    try {
        const db = getDB();
        const result = await db.collection('vendors').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { isActive: false } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: 'Vendor not found' });
        res.json({ message: 'Vendor suspended successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Remove vendor
 */
router.delete('/vendor/:id', auditMiddleware('DELETE_VENDOR'), async (req, res) => {
    try {
        const db = getDB();
        const result = await db.collection('vendors').deleteOne({ _id: new ObjectId(req.params.id) });
        if (result.deletedCount === 0) return res.status(404).json({ error: 'Vendor not found' });
        res.json({ message: 'Vendor removed successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Suspend supplier
 */
router.patch('/supplier/:id/suspend', auditMiddleware('SUSPEND_SUPPLIER'), async (req, res) => {
    try {
        const db = getDB();
        const result = await db.collection('suppliers').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { isSuspended: true } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: 'Supplier not found' });
        res.json({ message: 'Supplier suspended successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Unsuspend supplier
 */
router.patch('/supplier/:id/unsuspend', auditMiddleware('UNSUSPEND_SUPPLIER'), async (req, res) => {
    try {
        const db = getDB();
        const result = await db.collection('suppliers').updateOne(
            { _id: new ObjectId(req.params.id) },
            { $set: { isSuspended: false } }
        );
        if (result.matchedCount === 0) return res.status(404).json({ error: 'Supplier not found' });
        res.json({ message: 'Supplier unsuspended successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Remove supplier
 */
router.delete('/supplier/:id', auditMiddleware('DELETE_SUPPLIER'), async (req, res) => {
    try {
        const db = getDB();
        const supplier = await db.collection('suppliers').findOne({ _id: new ObjectId(req.params.id) });
        if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

        const activeOrders = await db.collection('orders').countDocuments({
            supplierPhone: supplier.phone,
            status: { $in: ['pending', 'accepted', 'packed'] }
        });

        if (activeOrders > 0) {
            return res.status(400).json({ error: 'Cannot delete supplier with active pending orders' });
        }

        await db.collection('suppliers').deleteOne({ _id: new ObjectId(req.params.id) });
        res.json({ message: 'Supplier removed successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
