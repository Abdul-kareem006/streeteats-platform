import { createContext, useContext, useState, useEffect } from 'react';
import { setAccessToken, apiFetch } from '../services/api';
import { disconnectSocketClient } from '../services/socket';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const stored = localStorage.getItem('user');
        return stored ? JSON.parse(stored) : null;
    });

    const [userType, setUserType] = useState(() => {
        return localStorage.getItem('userType') || null;
    });

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            const token = localStorage.getItem('accessToken');
            if (token) {
                setAccessToken(token);
                try {
                    const res = await apiFetch('/api/auth/me');
                    if (res.ok) {
                        const data = await res.json();
                        setUser(data.user);
                        setUserType(data.user.role);
                        localStorage.setItem('user', JSON.stringify(data.user));
                        localStorage.setItem('userType', data.user.role);
                    } else {
                        logout();
                    }
                } catch {
                    // Retain local user if fetch fails offline
                }
            }
            setLoading(false);
        };
        initAuth();
    }, []);

    const login = (userData, role, accessToken) => {
        setUser(userData);
        setUserType(role);
        setAccessToken(accessToken);
        localStorage.setItem('user', JSON.stringify(userData));
        localStorage.setItem('userType', role);
    };

    const logout = async () => {
        try {
            await apiFetch('/api/auth/logout', { method: 'POST' });
        } catch { }
        setUser(null);
        setUserType(null);
        setAccessToken(null);
        localStorage.removeItem('user');
        localStorage.removeItem('userType');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('streeteats_vendor_cart');
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('streeteats_vendor_cart')) {
                localStorage.removeItem(key);
            }
        });
        disconnectSocketClient();
    };

    return (
        <AuthContext.Provider value={{ user, userType, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
