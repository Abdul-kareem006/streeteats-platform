const { ObjectId } = require('mongodb');
const { getDB, withTransaction } = require('../config/db');
const { publishEvent } = require('./eventBusService');

/**
 * Places orders atomically with stock reservation and MongoDB transaction protection.
 */
async function placeOrderService({ vendorUser, items, paymentMethod }) {
    const db = getDB();

    // 1. Verify vendor status
    const vendor = await db.collection('vendors').findOne({ phone: vendorUser.phone });
    if (!vendor || vendor.isActive === false) {
        throw new Error('Your vendor account is suspended or invalid. You cannot place orders.');
    }

    if (!items || items.length === 0) {
        throw new Error('Cart is empty');
    }

    const txResult = await withTransaction(async (session, activeDb) => {
        const targetDb = activeDb || db;

        // 2. Validate items, stock availability, MOQ, and supplier status
        for (const item of items) {
            const itemIdStr = item._id || item.itemId;
            let itemObjId;
            try { itemObjId = new ObjectId(itemIdStr); } catch { throw new Error(`Invalid item ID: ${itemIdStr}`); }

            const dbItem = await targetDb.collection('inventoryItems').findOne({ _id: itemObjId }, { session });
            if (!dbItem) {
                throw new Error(`Item "${item.name}" no longer exists in inventory.`);
            }
            if (dbItem.stock < item.quantity) {
                throw new Error(`Insufficient stock for "${item.name}". Available: ${dbItem.stock}, Requested: ${item.quantity}`);
            }
            if (dbItem.minOrder && item.quantity < dbItem.minOrder) {
                throw new Error(`Minimum order for "${item.name}" is ${dbItem.minOrder} units.`);
            }

            const supplier = await targetDb.collection('suppliers').findOne({ phone: item.supplierPhone }, { session });
            if (!supplier) {
                throw new Error(`Supplier for "${item.name}" not found.`);
            }
            if (supplier.isSuspended) {
                throw new Error(`Supplier "${supplier.shopname}" is suspended and cannot accept orders.`);
            }
            if (!supplier.shopStatus) {
                throw new Error(`Supplier "${supplier.shopname}" is currently closed.`);
            }
        }

        // 3. Group items by supplier for separate sub-orders
        const supplierGroups = {};
        for (const item of items) {
            const key = item.supplierPhone;
            if (!supplierGroups[key]) {
                supplierGroups[key] = {
                    supplierPhone: key,
                    supplierName: item.supplierName,
                    items: []
                };
            }
            supplierGroups[key].items.push({
                itemId: item._id || item.itemId,
                name: item.name,
                price: Number(item.price),
                quantity: Number(item.quantity)
            });
        }

        const createdOrders = [];
        const orderIds = [];

        // 4. Execute Atomic Stock Deductions and Insert Orders
        for (const group of Object.values(supplierGroups)) {
            // Deduct stock conditionally using atomic engine update: stock >= item.quantity
            for (const item of group.items) {
                const updateRes = await targetDb.collection('inventoryItems').updateOne(
                    { _id: new ObjectId(item.itemId), stock: { $gte: item.quantity } },
                    { $inc: { stock: -item.quantity } },
                    session ? { session } : {}
                );

                if (updateRes.modifiedCount === 0) {
                    throw new Error(`Stock contention race condition for "${item.name}". Please try placing order again.`);
                }
            }

            const subtotal = group.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

            const orderDoc = {
                vendorPhone: vendor.phone,
                vendorName: vendor.fullName,
                vendorShop: vendor.shopname,
                vendorLocation: vendor.shoploc,
                supplierPhone: group.supplierPhone,
                supplierName: group.supplierName,
                items: group.items,
                subtotal,
                paymentMethod: paymentMethod || 'Cash on Delivery',
                status: 'pending',
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const result = await targetDb.collection('orders').insertOne(orderDoc, session ? { session } : {});
            orderDoc._id = result.insertedId;
            orderIds.push(result.insertedId);
            createdOrders.push(orderDoc);
        }

        return { success: true, message: 'Order placed successfully', orderIds, orders: createdOrders };
    });

    // 5. Publish order.created events after transaction commits
    for (const order of txResult.orders) {
        publishEvent('order.created', { order }).catch(e => console.error('Event publish error:', e.message));
    }

    return txResult;
}

/**
 * Updates order status (accepted, packed, delivered, rejected) with stock restoration on rejection & trust score update.
 */
async function updateOrderStatusService({ orderId, status, user }) {
    const db = getDB();
    const validStatuses = ['accepted', 'packed', 'delivered', 'rejected'];
    if (!validStatuses.includes(status)) {
        throw new Error('Invalid order status transition');
    }

    let objId;
    try { objId = new ObjectId(orderId); } catch { throw new Error('Invalid Order ID'); }

    const order = await db.collection('orders').findOne({ _id: objId });
    if (!order) throw new Error('Order not found');

    // Supplier ownership verification (IDOR protection)
    if (user.role === 'supplier' && order.supplierPhone !== user.phone) {
        throw new Error('Unauthorized to modify this order');
    }

    const previousStatus = order.status;

    await db.collection('orders').updateOne(
        { _id: objId },
        { $set: { status, updatedAt: new Date() } }
    );

    // Stock Restoration if order is rejected
    if (status === 'rejected' && previousStatus !== 'rejected' && previousStatus !== 'cancelled') {
        for (const item of order.items) {
            await db.collection('inventoryItems').updateOne(
                { _id: new ObjectId(item.itemId) },
                { $inc: { stock: item.quantity } }
            );
        }
    }

    // Publish order status update event for async Socket.IO, trust score, email & audit workers
    publishEvent('order.status_updated', {
        orderId: order._id,
        supplierPhone: order.supplierPhone,
        supplierName: order.supplierName,
        vendorPhone: order.vendorPhone,
        status,
        previousStatus,
        updatedBy: user.phone || user.userId || 'system',
        updatedByRole: user.role
    }).catch(e => console.error('Event publish error:', e.message));

    return { message: `Order status updated to ${status}` };
}

/**
 * Cancels a pending order (Vendor action) and restores stock.
 */
async function cancelOrderService({ orderId, user }) {
    const db = getDB();
    let objId;
    try { objId = new ObjectId(orderId); } catch { throw new Error('Invalid Order ID'); }

    const order = await db.collection('orders').findOne({ _id: objId });
    if (!order) throw new Error('Order not found');

    // Vendor ownership verification (IDOR protection)
    if (user.role === 'vendor' && order.vendorPhone !== user.phone) {
        throw new Error('Unauthorized to cancel this order');
    }

    if (order.status !== 'pending') {
        throw new Error('Only pending orders can be cancelled');
    }

    await db.collection('orders').updateOne(
        { _id: objId },
        { $set: { status: 'cancelled', updatedAt: new Date() } }
    );

    // Restore item stock
    for (const item of order.items) {
        await db.collection('inventoryItems').updateOne(
            { _id: new ObjectId(item.itemId) },
            { $inc: { stock: item.quantity } }
        );
    }

    // Publish order cancelled event for async Socket.IO, trust score & audit workers
    publishEvent('order.cancelled', {
        orderId: order._id,
        supplierPhone: order.supplierPhone,
        supplierName: order.supplierName,
        vendorPhone: order.vendorPhone,
        status: 'cancelled',
        cancelledBy: user.phone || user.userId || 'vendor',
        cancelledByRole: user.role
    }).catch(e => console.error('Event publish error:', e.message));

    return { message: 'Order cancelled successfully and stock restored' };
}

module.exports = {
    placeOrderService,
    updateOrderStatusService,
    cancelOrderService
};
