import { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { initSocketClient, disconnectSocketClient } from '../services/socket';
import { useToast } from '../components/Toast';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
    const { user } = useAuth();
    const [socket, setSocket] = useState(null);
    const toast = useToast();

    useEffect(() => {
        if (user) {
            const sk = initSocketClient();
            setSocket(sk);

            if (sk) {
                // Global Toast Notifications on Real-Time Socket Events
                sk.on('order:new', (order) => {
                    toast(`🔔 New Order received #${order._id.slice(-6)} from ${order.vendorName}!`, 'success');
                });

                sk.on('order:status_change', (data) => {
                    toast(`📦 Order status updated to "${data.status.toUpperCase()}"`, 'info');
                });

                sk.on('grievance:new', (grievance) => {
                    toast(`⚠️ Grievance posted: ${grievance.issueType}`, 'warning');
                });

                sk.on('trust_score:updated', (data) => {
                    toast(`⭐ Your Trust Score updated to ${data.trustScore}%`, 'success');
                });
            }

            return () => {
                disconnectSocketClient();
            };
        } else {
            disconnectSocketClient();
            setSocket(null);
        }
    }, [user]);

    return (
        <SocketContext.Provider value={{ socket }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => useContext(SocketContext);
