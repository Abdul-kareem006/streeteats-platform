const express = require('express');
const multer = require('multer');
const path = require('path');
const { getDB } = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { publishEvent } = require('../services/eventBusService');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticateToken);

/**
 * @openapi
 * /api/grievance:
 *   post:
 *     tags: [Grievances]
 *     summary: Submit a new vendor/supplier grievance with optional attachments
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               supplierName: { type: string }
 *               supplierShop: { type: string }
 *               vendorName: { type: string }
 *               vendorLocation: { type: string }
 *               issueDate: { type: string }
 *               issueType: { type: string }
 *               issueDetails: { type: string }
 *               attachments:
 *                 type: array
 *                 items: { type: string, format: binary }
 *     responses:
 *       201: { description: Grievance submitted successfully }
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

        // Find supplier by shop name and publish grievance event for trust score, socket & audit workers
        const supplier = await db.collection('suppliers').findOne({ shopname: req.body.supplierShop });
        publishEvent('grievance.created', {
            grievance,
            supplierPhone: supplier ? supplier.phone : null
        }).catch(e => console.error('Event publish error:', e.message));

        res.status(201).json({ message: 'Grievance submitted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * @openapi
 * /api/grievance:
 *   get:
 *     tags: [Grievances]
 *     summary: List all submitted grievances (Admin only)
 *     responses:
 *       200: { description: List of grievances }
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
