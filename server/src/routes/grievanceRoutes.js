const express = require('express');
const multer = require('multer');
const path = require('path');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { updateSupplierTrustScore } = require('../services/trustScoreService');
const socketService = require('../services/socketService');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticateToken);

/**
 * POST /api/grievance: Submit a new grievance
 */
router.post('/', upload.array('attachments', 5), async (req, res) => {
    try {
        const db = getDB();
        const grievance = {
            supplierName: req.body.supplierName,
            supplierShop: req.body.supplierShop,
            vendorName: req.body.vendorName || req.user.fullName,
            vendorLocation: req.body.vendorLocation || '',
            issueDate: req.body.issueDate,
            issueType: req.body.issueType,
            issueDetails: req.body.issueDetails,
            postedBy: req.user.phone || req.user.email,
            postedRole: req.user.role,
            attachments: req.files ? req.files.map(f => f.filename) : [],
            status: 'open',
            createdAt: new Date()
        };

        await db.collection('grievances').insertOne(grievance);

        // Find supplier by shop name to trigger trust score update
        const supplier = await db.collection('suppliers').findOne({ shopname: req.body.supplierShop });
        if (supplier) {
            updateSupplierTrustScore(supplier.phone).catch(e => console.error('Trust update error:', e.message));
            socketService.emitToSupplier(supplier.phone, 'grievance:new', grievance);
        }

        socketService.emitToAdmin('grievance:new', grievance);

        res.status(201).json({ message: 'Grievance submitted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * GET /api/grievances: List all grievances (Admin)
 */
router.get('/', authorizeRoles('admin'), async (req, res) => {
    try {
        const db = getDB();
        const grievances = await db.collection('grievances').find().sort({ createdAt: -1 }).toArray();
        res.json({ grievances });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
