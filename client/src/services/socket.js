import { io } from 'socket.io-client';
import { getAccessToken } from './api';

let socket = null;

export const initSocketClient = () => {
    const token = getAccessToken();
    if (!token) return null;

    if (socket && socket.connected) {
        return socket;
    }

    socket = io(window.location.origin, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
    });

    socket.on('connect', () => {
        console.log('⚡ Connected to StreetEats Real-Time Socket Server');
    });

    socket.on('connect_error', (err) => {
        console.warn('⚠️ Socket connection warning:', err.message);
    });

    return socket;
};

export const disconnectSocketClient = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};

export const getSocket = () => socket;
