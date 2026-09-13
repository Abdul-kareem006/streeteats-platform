const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'streeteats_jwt_access_secret_super_secure_key_2026!';

let io;

function initSocket(server) {
    io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_URL || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    // Handshake Authentication Middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;
        if (!token) {
            return next(new Error('Authentication token required for WebSocket connection'));
        }

        jwt.verify(token, JWT_SECRET, (err, decoded) => {
            if (err) {
                return next(new Error('Invalid WebSocket authentication token'));
            }
            socket.user = decoded;
            next();
        });
    });

    io.on('connection', (socket) => {
        const user = socket.user;
        console.log(`🔌 Socket connected: User ${user.phone || user.userId || user._id} [Role: ${user.role}]`);

        // Join specific targeted room based on user role and identity
        if (user.role === 'supplier' && user.phone) {
            const room = `supplier:${user.phone}`;
            socket.join(room);
            console.log(`📡 Socket joined room: ${room}`);
        } else if (user.role === 'vendor' && user.phone) {
            const room = `vendor:${user.phone}`;
            socket.join(room);
            console.log(`📡 Socket joined room: ${room}`);
        } else if (user.role === 'admin') {
            socket.join('admin_room');
            console.log('📡 Socket joined admin_room');
        }

        socket.on('disconnect', () => {
            console.log(`🔌 Socket disconnected: ${socket.id}`);
        });
    });

    return io;
}

function getIO() {
    if (!io) {
        throw new Error('Socket.io not initialized');
    }
    return io;
}

function emitToSupplier(supplierPhone, event, data) {
    if (io) {
        io.to(`supplier:${supplierPhone}`).emit(event, data);
    }
}

function emitToVendor(vendorPhone, event, data) {
    if (io) {
        io.to(`vendor:${vendorPhone}`).emit(event, data);
    }
}

function emitToAdmin(event, data) {
    if (io) {
        io.to('admin_room').emit(event, data);
    }
}

module.exports = {
    initSocket,
    getIO,
    emitToSupplier,
    emitToVendor,
    emitToAdmin
};
