const { subscribeEvent } = require('./eventBusService');
const socketService = require('./socketService');
const trustScoreService = require('./trustScoreService');
const emailService = require('./emailService');
const auditLogger = require('../middleware/auditLogger');
const { getDB } = require('../config/db');

let consumersRegistered = false;

/**
 * Registers all RabbitMQ / Event-Bus worker queues and topic bindings.
 */
async function registerEventConsumers() {
    if (consumersRegistered) return;
    consumersRegistered = true;

    // 1. Real-Time WebSocket Fan-Out Worker
    await subscribeEvent(
        'streeteats.socket.notifications',
        ['order.*', 'grievance.created', 'trust_score.updated'],
        async (payload, meta) => {
            const routingKey = meta?.routingKey;

            if (routingKey === 'order.created') {
                const order = payload.order || payload;
                socketService.emitToSupplier(order.supplierPhone, 'order:new', order);
                socketService.emitToAdmin('order:new', order);
            } else if (routingKey === 'order.status_updated') {
                const { orderId, supplierPhone, vendorPhone, status, previousStatus } = payload;
                socketService.emitToVendor(vendorPhone, 'order:status_change', {
                    orderId,
                    status,
                    previousStatus
                });
                socketService.emitToSupplier(supplierPhone, 'order:status_change', {
                    orderId,
                    status,
                    previousStatus
                });
            } else if (routingKey === 'order.cancelled') {
                const { orderId, supplierPhone, vendorPhone } = payload;
                socketService.emitToSupplier(supplierPhone, 'order:status_change', {
                    orderId,
                    status: 'cancelled'
                });
                socketService.emitToVendor(vendorPhone, 'order:status_change', {
                    orderId,
                    status: 'cancelled'
                });
            } else if (routingKey === 'grievance.created') {
                const { grievance, supplierPhone } = payload;
                if (supplierPhone) {
                    socketService.emitToSupplier(supplierPhone, 'grievance:new', grievance);
                }
                socketService.emitToAdmin('grievance:new', grievance);
            } else if (routingKey === 'trust_score.updated') {
                socketService.emitToSupplier(payload.supplierPhone, 'trust_score:updated', payload);
            }
        }
    );

    // 2. Supplier Trust Score Recalculation Worker
    await subscribeEvent(
        'streeteats.trust_score.worker',
        ['order.status_updated', 'order.cancelled', 'grievance.created'],
        async (payload, meta) => {
            const routingKey = meta?.routingKey;

            if (routingKey === 'order.status_updated') {
                if (payload.status === 'delivered' || payload.status === 'rejected') {
                    await trustScoreService.updateSupplierTrustScore(payload.supplierPhone);
                }
            } else if (routingKey === 'order.cancelled') {
                if (payload.supplierPhone) {
                    await trustScoreService.updateSupplierTrustScore(payload.supplierPhone);
                }
            } else if (routingKey === 'grievance.created') {
                if (payload.supplierPhone) {
                    await trustScoreService.updateSupplierTrustScore(payload.supplierPhone);
                }
            }
        }
    );

    // 3. Transactional Email Notification Worker
    await subscribeEvent(
        'streeteats.email.worker',
        ['user.registered', 'order.status_updated'],
        async (payload, meta) => {
            const routingKey = meta?.routingKey;

            if (routingKey === 'user.registered') {
                if (payload.email) {
                    await emailService.sendWelcomeEmail({
                        to: payload.email,
                        fullName: payload.fullName,
                        role: payload.role
                    });
                }
            } else if (routingKey === 'order.status_updated') {
                let vendorEmail = payload.vendorEmail;
                if (!vendorEmail && payload.vendorPhone) {
                    try {
                        const db = getDB();
                        const vendor = await db.collection('vendors').findOne(
                            { phone: payload.vendorPhone },
                            { projection: { email: 1 } }
                        );
                        vendorEmail = vendor?.email;
                    } catch {
                        vendorEmail = null;
                    }
                }
                if (vendorEmail) {
                    await emailService.sendOrderStatusEmail({
                        to: vendorEmail,
                        orderId: payload.orderId,
                        status: payload.status,
                        supplierName: payload.supplierName || 'Supplier'
                    });
                }
            }
        }
    );

    // 4. Domain Audit Log Worker
    await subscribeEvent(
        'streeteats.audit.worker',
        ['user.registered', 'order.*', 'grievance.created'],
        async (payload, meta) => {
            const routingKey = meta?.routingKey;
            let auditEntry = null;

            if (routingKey === 'user.registered') {
                auditEntry = {
                    userId: payload.phone || payload.email || 'anonymous',
                    userRole: payload.role || 'none',
                    action: 'USER_REGISTERED',
                    targetResource: `/api/auth/register/${payload.role}`,
                    details: { fullName: payload.fullName, email: payload.email }
                };
            } else if (routingKey === 'order.created') {
                const order = payload.order || payload;
                auditEntry = {
                    userId: order.vendorPhone,
                    userRole: 'vendor',
                    action: 'ORDER_CREATED',
                    targetResource: `/api/orders/${order._id}`,
                    details: {
                        orderId: order._id,
                        supplierPhone: order.supplierPhone,
                        subtotal: order.subtotal,
                        paymentMethod: order.paymentMethod
                    }
                };
            } else if (routingKey === 'order.status_updated') {
                auditEntry = {
                    userId: payload.updatedBy || payload.supplierPhone || 'system',
                    userRole: payload.updatedByRole || 'supplier',
                    action: 'ORDER_STATUS_UPDATED',
                    targetResource: `/api/orders/${payload.orderId}/status`,
                    details: {
                        orderId: payload.orderId,
                        status: payload.status,
                        previousStatus: payload.previousStatus
                    }
                };
            } else if (routingKey === 'order.cancelled') {
                auditEntry = {
                    userId: payload.cancelledBy || payload.vendorPhone || 'vendor',
                    userRole: payload.cancelledByRole || 'vendor',
                    action: 'ORDER_CANCELLED',
                    targetResource: `/api/orders/${payload.orderId}/cancel`,
                    details: { orderId: payload.orderId, supplierPhone: payload.supplierPhone }
                };
            } else if (routingKey === 'grievance.created') {
                const grievance = payload.grievance || payload;
                auditEntry = {
                    userId: grievance.postedBy || 'anonymous',
                    userRole: grievance.postedRole || 'vendor',
                    action: 'GRIEVANCE_CREATED',
                    targetResource: '/api/grievance',
                    details: {
                        supplierShop: grievance.supplierShop,
                        issueType: grievance.issueType
                    }
                };
            }

            if (auditEntry) {
                await auditLogger.logAuditEvent(auditEntry);
            }
        }
    );
}

function resetConsumersForTest() {
    consumersRegistered = false;
}

module.exports = {
    registerEventConsumers,
    resetConsumersForTest
};
