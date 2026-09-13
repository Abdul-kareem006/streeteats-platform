require('dotenv').config();
const { MongoClient } = require('mongodb');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'streeteats';

const INITIAL_MASTER_PRODUCTS = [
    { name: 'Fresh Tomatoes', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Farm fresh red ripe tomatoes', imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500' },
    { name: 'Onions (Red)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Grade-A red onions', imageUrl: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cf?w=500' },
    { name: 'Potatoes (Jyoti)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Starchy potatoes ideal for frying & chaat', imageUrl: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500' },
    { name: 'Refined Cooking Oil', category: 'Oil & Ghee', subcategory: 'Cooking Medium', unit: 'Liter', description: 'High smoke point refined sunflower oil', imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500' },
    { name: 'Commercial LPG Cylinder (19kg)', category: 'Fuel & Utility', subcategory: 'Commercial Gas', unit: 'Cylinder', description: 'Commercial blue gas cylinder', imageUrl: 'https://images.unsplash.com/photo-1585864817441-2a4c14397750?w=500' },
    { name: 'Wheat Flour (Atta)', category: 'Grains & Flour', subcategory: 'Flour', unit: 'kg', description: 'Whole wheat chakki fresh atta', imageUrl: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500' },
    { name: 'Basmati Rice (Boiled)', category: 'Grains & Flour', subcategory: 'Rice', unit: 'kg', description: 'Long grain rice for biryani and meals', imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500' },
    { name: 'Fresh Paneer (Cottage Cheese)', category: 'Dairy', subcategory: 'Fresh Dairy', unit: 'kg', description: 'Soft & fresh cream paneer blocks', imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500' },
    { name: 'Garam Masala Powder', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'Aromatic authentic spice blend', imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500' },
    { name: 'Full Cream Milk (5L Polybag)', category: 'Dairy', subcategory: 'Fresh Milk', unit: 'Pouch', description: '6.0% fat fresh milk for tea & sweets', imageUrl: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500' }
];

async function seedCatalogAndIndexes() {
    console.log('🌱 Starting Master Product Catalog Seeding & Index Creation...');
    const client = new MongoClient(MONGO_URL);
    await client.connect();
    const db = client.db(DB_NAME);

    // 1. Seed Master Products
    const masterColl = db.collection('masterProducts');
    for (const prod of INITIAL_MASTER_PRODUCTS) {
        await masterColl.updateOne(
            { name: prod.name },
            { $set: { ...prod, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
            { upsert: true }
        );
    }
    console.log(`✅ Seeded ${INITIAL_MASTER_PRODUCTS.length} master products.`);

    // 2. Create Database Indexes
    console.log('📌 Creating Performance Indexes on MongoDB collections...');

    // Vendors Indexes
    await db.collection('vendors').createIndex({ email: 1 }, { unique: true, sparse: true });
    await db.collection('vendors').createIndex({ phone: 1 }, { unique: true });
    await db.collection('vendors').createIndex({ verified: 1, isActive: 1 });

    // Suppliers Indexes
    await db.collection('suppliers').createIndex({ email: 1 }, { unique: true, sparse: true });
    await db.collection('suppliers').createIndex({ phone: 1 }, { unique: true });
    await db.collection('suppliers').createIndex({ verified: 1, isSuspended: 1, trustScore: -1 });

    // Orders Indexes
    await db.collection('orders').createIndex({ supplierPhone: 1, status: 1, createdAt: -1 });
    await db.collection('orders').createIndex({ vendorPhone: 1, createdAt: -1 });

    // Inventory Items Indexes
    await db.collection('inventoryItems').createIndex({ phone: 1 });
    await db.collection('inventoryItems').createIndex({ productId: 1, price: 1 });
    await db.collection('inventoryItems').createIndex({ name: 'text' });

    // Master Products Indexes
    await masterColl.createIndex({ name: 'text', category: 'text' });
    await masterColl.createIndex({ category: 1, subcategory: 1 });

    console.log('🚀 Indexing complete!');
    await client.close();
}

if (require.main === module) {
    seedCatalogAndIndexes().catch(err => {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    });
}

module.exports = { seedCatalogAndIndexes };
