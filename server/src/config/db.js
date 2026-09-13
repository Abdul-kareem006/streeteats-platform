const { MongoClient } = require('mongodb');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'streeteats';

let client;
let db;

async function connectDB() {
    if (db) return db;
    try {
        client = new MongoClient(MONGO_URL, {
            maxPoolSize: 50,
            minPoolSize: 10,
            serverSelectionTimeoutMS: 5000,
        });
        await client.connect();
        db = client.db(DB_NAME);
        console.log(`✅ MongoDB Connected to database: ${DB_NAME}`);
        return db;
    } catch (err) {
        console.error('❌ MongoDB Connection Error:', err.message);
        process.exit(1);
    }
}

function getDB() {
    if (!db) {
        throw new Error('Database not initialized. Call connectDB first.');
    }
    return db;
}

function getClient() {
    if (!client) {
        throw new Error('MongoClient not connected. Call connectDB first.');
    }
    return client;
}

/**
 * Execute work within a MongoDB transaction session if supported,
 * otherwise execute gracefully in fallback mode (for standalone Mongo instances).
 */
async function withTransaction(workFn) {
    const mongoClient = getClient();
    const session = mongoClient.startSession();
    try {
        let result;
        try {
            await session.withTransaction(async () => {
                result = await workFn(session, getDB());
            });
        } catch (txnError) {
            // Check if error is due to Standalone / non-replica set environment
            if (
                txnError.message.includes('Transaction numbers are only allowed on a replica set member') ||
                txnError.message.includes('standalone')
            ) {
                console.warn('⚠️ MongoDB Transaction unsupported on standalone node. Falling back to atomic non-transactional execution.');
                result = await workFn(null, getDB());
            } else {
                throw txnError;
            }
        }
        return result;
    } finally {
        await session.endSession();
    }
}

module.exports = {
    connectDB,
    getDB,
    getClient,
    withTransaction
};
