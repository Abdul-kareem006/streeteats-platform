require('dotenv').config();
const { MongoClient } = require('mongodb');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'streeteats';

async function debugInventory() {
    const client = new MongoClient(MONGO_URL);
    await client.connect();
    const db = client.db(DB_NAME);

    const suppliers = await db.collection('suppliers').find({}).toArray();
    console.log(`Found ${suppliers.length} suppliers.`);
    if (suppliers.length > 0) {
        console.log('Sample Supplier:', {
            name: suppliers[0].name,
            shopname: suppliers[0].shopname,
            phone: suppliers[0].phone,
            phoneType: typeof suppliers[0].phone,
            shopStatus: suppliers[0].shopStatus
        });
    }

    const inventoryCount = await db.collection('inventoryItems').countDocuments();
    console.log(`Total inventoryItems in DB: ${inventoryCount}`);

    const sampleInventory = await db.collection('inventoryItems').find({}).limit(5).toArray();
    if (sampleInventory.length > 0) {
        console.log('Sample Inventory Item:', {
            name: sampleInventory[0].name,
            phone: sampleInventory[0].phone,
            phoneType: typeof sampleInventory[0].phone,
            shopname: sampleInventory[0].shopname,
            price: sampleInventory[0].price,
            stock: sampleInventory[0].stock
        });
    }

    if (suppliers.length > 0) {
        const firstPhone = suppliers[0].phone;
        const matchingItems = await db.collection('inventoryItems').find({ phone: firstPhone }).toArray();
        console.log(`Matching items for supplier phone "${firstPhone}": ${matchingItems.length}`);
        
        // Check string vs regex vs coercion
        const matchingStr = await db.collection('inventoryItems').find({ phone: String(firstPhone) }).toArray();
        console.log(`Matching items with String("${firstPhone}"): ${matchingStr.length}`);
    }

    await client.close();
}

debugInventory();
