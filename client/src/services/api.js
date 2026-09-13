/**
 * StreetEats API Client Wrapper
 * Handles JWT Access Token Injection, Token Renewal (Refresh Rotation), and Unified Error Handling.
 */

let accessTokenInMemory = localStorage.getItem('accessToken') || null;

export const setAccessToken = (token) => {
    accessTokenInMemory = token;
    if (token) {
        localStorage.setItem('accessToken', token);
    } else {
        localStorage.removeItem('accessToken');
    }
};

export const getAccessToken = () => accessTokenInMemory;

export const apiFetch = async (url, options = {}) => {
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    if (options.body instanceof FormData) {
        delete headers['Content-Type'];
    }

    if (accessTokenInMemory) {
        headers['Authorization'] = `Bearer ${accessTokenInMemory}`;
    }

    const config = {
        ...options,
        headers,
        credentials: 'omit'
    };

    let response = await fetch(url, config);

    // If 401 TOKEN_EXPIRED, attempt transparent token refresh
    if (response.status === 401) {
        let errData;
        try { errData = await response.clone().json(); } catch { errData = {}; }

        if (errData.code === 'TOKEN_EXPIRED') {
            try {
                const refreshRes = await fetch('/api/auth/refresh', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'omit'
                });

                if (refreshRes.ok) {
                    const { accessToken } = await refreshRes.json();
                    setAccessToken(accessToken);
                    // Retry original request with new access token
                    headers['Authorization'] = `Bearer ${accessToken}`;
                    response = await fetch(url, { ...options, headers, credentials: 'omit' });
                } else {
                    // Refresh failed -> clear auth state
                    setAccessToken(null);
                    localStorage.removeItem('user');
                    localStorage.removeItem('userType');
                    window.location.href = '/login';
                }
            } catch (refreshErr) {
                setAccessToken(null);
                window.location.href = '/login';
            }
        }
    }

    return response;
};
