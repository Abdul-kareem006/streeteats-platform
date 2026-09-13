const https = require('https');

const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY || 'AIzaSyBMN9n42OCIPnddKUrcl-7nJKdx9Bx_fPg';

/**
 * Calculates road distance and shipping charge using Google Routes API v2
 */
async function calculateShippingCharge(originAddress, destinationAddress) {
    return new Promise((resolve) => {
        if (!originAddress || !destinationAddress) {
            return resolve(getFallbackCharge(15));
        }

        // Clean addresses for Google Maps API
        const origin = originAddress.includes('India') ? originAddress : `${originAddress}, India`;
        const destination = destinationAddress.includes('India') ? destinationAddress : `${destinationAddress}, India`;

        const postData = JSON.stringify({
            origin: { address: origin },
            destination: { address: destination },
            travelMode: 'DRIVE'
        });

        const req = https.request('https://routes.googleapis.com/directions/v2:computeRoutes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': GOOGLE_API_KEY,
                'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration'
            },
            timeout: 5000
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    if (res.statusCode === 200 && parsed.routes && parsed.routes.length > 0) {
                        const meters = parsed.routes[0].distanceMeters || 10000;
                        const distanceKm = Math.round((meters / 1000) * 10) / 10;
                        
                        // Free shipping within 10 km radius. Beyond 10 km: ₹15 base + ₹3/km
                        const FREE_RADIUS_KM = 10;
                        const shippingCharge = distanceKm <= FREE_RADIUS_KM 
                            ? 0 
                            : Math.round(15 + ((distanceKm - FREE_RADIUS_KM) * 3));

                        return resolve({
                            distanceMeters: meters,
                            distanceKm,
                            distanceText: distanceKm <= FREE_RADIUS_KM ? `${distanceKm} km (Free Shipping)` : `${distanceKm} km`,
                            shippingCharge,
                            isFreeShipping: distanceKm <= FREE_RADIUS_KM,
                            isGoogleMaps: true
                        });
                    }
                } catch (err) {
                    console.error('Google Maps API parse error:', err.message);
                }
                return resolve(getFallbackCharge(5));
            });
        });

        req.on('error', (err) => {
            console.warn('Google Maps API request error, using fallback:', err.message);
            return resolve(getFallbackCharge(5));
        });

        req.on('timeout', () => {
            req.destroy();
            return resolve(getFallbackCharge(5));
        });

        req.write(postData);
        req.end();
    });
}

function getFallbackCharge(estimatedKm = 5) {
    const FREE_RADIUS_KM = 10;
    const shippingCharge = estimatedKm <= FREE_RADIUS_KM 
        ? 0 
        : Math.round(15 + ((estimatedKm - FREE_RADIUS_KM) * 3));
    return {
        distanceMeters: estimatedKm * 1000,
        distanceKm: estimatedKm,
        distanceText: estimatedKm <= FREE_RADIUS_KM ? `${estimatedKm} km (Free Shipping)` : `${estimatedKm} km`,
        shippingCharge,
        isFreeShipping: estimatedKm <= FREE_RADIUS_KM,
        isGoogleMaps: false
    };
}

module.exports = {
    calculateShippingCharge
};
