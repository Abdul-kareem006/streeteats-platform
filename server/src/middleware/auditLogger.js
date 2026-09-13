const morgan = require('morgan');
const { getDB } = require('../config/db');

// Morgan format for stdout HTTP request logs
const httpLogger = morgan('dev');

/**
 * Log critical administrative or security actions to DB audit trail
 */
async function logAuditEvent({ userId, userRole, action, targetResource, details, ip }) {
    try {
        const db = getDB();
        const auditEntry = {
            userId: userId || 'anonymous',
            userRole: userRole || 'none',
            action,
            targetResource: targetResource || '',
            details: details || {},
            ip: ip || '',
            timestamp: new Date()
        };
        await db.collection('auditLogs').insertOne(auditEntry);
    } catch (err) {
        console.error('⚠️ Audit Log Error:', err.message);
    }
}

/**
 * Audit Middleware Wrapper for critical routes
 */
function auditMiddleware(actionName) {
    return (req, res, next) => {
        const originalSend = res.send;
        res.send = function (data) {
            res.send = originalSend;
            if (res.statusCode >= 200 && res.statusCode < 300) {
                logAuditEvent({
                    userId: req.user ? (req.user.phone || req.user.userId || req.user._id) : 'anonymous',
                    userRole: req.user ? req.user.role : 'none',
                    action: actionName,
                    targetResource: req.originalUrl,
                    details: { method: req.method, params: req.params, body: req.body },
                    ip: req.ip
                });
            }
            return res.send(data);
        };
        next();
    };
}

module.exports = {
    httpLogger,
    logAuditEvent,
    auditMiddleware
};
