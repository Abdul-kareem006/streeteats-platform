require('dotenv').config();
const { MongoClient } = require('mongodb');

async function openAllShops() {
    const mongoUrls = [
        process.env.MONGO_URL,
        'mongodb://localhost:27017',
        'mongodb://mongodb:27017'
    ].filter(Boolean);

    for (const url of mongoUrls) {
        try {
            console.log(`🏪 Connecting to MongoDB at ${url} to set all shops OPEN...`);
            const client = new MongoClient(url);
            await client.connect();
            const db = client.db('streeteats');

            const result = await db.collection('suppliers').updateMany(
                {},
                {
                    $set: {
                        shopStatus: true,
                        isShopOpen: true,
                        status: 'OPEN',
                        verified: true,
                        isSuspended: false
                    }
                }
            );

            // Also ensure vendors are active and verified
            await db.collection('vendors').updateMany(
                {},
                {
                    $set: {
                        verified: true,
                        isSuspended: false
                    }
                }
            );

            console.log(`✅ Successfully updated ${result.modifiedCount} supplier shops to OPEN & Verified status at ${url}!`);
            await client.close();
        } catch (err) {
            console.warn(`Connection to ${url} failed or finished:`, err.message);
        }
    }
}

openAllShops().catch(err => {
    console.error('Error opening shops:', err);
    process.exit(1);
});
