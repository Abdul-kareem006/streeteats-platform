const express = require('express');
const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { auditMiddleware } = require('../middleware/auditLogger');

const router = express.Router();

router.use(authenticateToken);
router.use(authorizeRoles('admin'));

/**
 * @openapi
 * /api/admin/unverified-users:
 *   get:
 *     tags: [Admin]
 *     summary: List unverified vendors and suppliers
 *     responses:
 *       200: { description: Unverified vendors and suppliers }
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
 * @openapi
 * /api/admin/{userType}/{id}/verify:
 *   patch:
 *     tags: [Admin]
 *     summary: Verify a vendor or supplier account
 *     parameters:
 *       - in: path
 *         name: userType
 *         required: true
 *         schema: { type: string, enum: [vendor, supplier] }
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User verified successfully }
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
 * @openapi
 * /api/admin/reject-user/{userType}/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Reject and remove an unverified vendor or supplier
 *     parameters:
 *       - in: path
 *         name: userType
 *         required: true
 *         schema: { type: string, enum: [vendor, supplier] }
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User rejected and removed }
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
 * @openapi
 * /api/admin/stats:
 *   get:
 *     tags: [Admin]
 *     summary: Get platform-wide order, revenue, user, and grievance stats
 *     responses:
 *       200: { description: Platform summary statistics }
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
 * @openapi
 * /api/admin/vendors:
 *   get:
 *     tags: [Admin]
 *     summary: List all vendors with order counts
 *     responses:
 *       200: { description: List of vendors }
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
 * @openapi
 * /api/admin/suppliers:
 *   get:
 *     tags: [Admin]
 *     summary: List all suppliers with completed order counts
 *     responses:
 *       200: { description: List of suppliers }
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
 * @openapi
 * /api/admin/orders:
 *   get:
 *     tags: [Admin]
 *     summary: List all platform orders
 *     responses:
 *       200: { description: All orders sorted newest first }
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
 * @openapi
 * /api/admin/vendor/{id}/suspend:
 *   patch:
 *     tags: [Admin]
 *     summary: Suspend a vendor account
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Vendor suspended successfully }
 *       404: { description: Vendor not found }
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
 * @openapi
 * /api/admin/vendor/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Delete a vendor account
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Vendor removed successfully }
 *       404: { description: Vendor not found }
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
 * @openapi
 * /api/admin/supplier/{id}/suspend:
 *   patch:
 *     tags: [Admin]
 *     summary: Suspend a supplier account
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Supplier suspended successfully }
 *       404: { description: Supplier not found }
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
 * @openapi
 * /api/admin/supplier/{id}/unsuspend:
 *   patch:
 *     tags: [Admin]
 *     summary: Unsuspend a supplier account
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Supplier unsuspended successfully }
 *       404: { description: Supplier not found }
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
 * @openapi
 * /api/admin/supplier/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Remove a supplier (blocked if active orders exist)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Supplier removed successfully }
 *       400: { description: Supplier has active pending orders }
 *       404: { description: Supplier not found }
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
