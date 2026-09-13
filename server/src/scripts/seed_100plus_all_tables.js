require('dotenv').config();
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'streeteats';

// Comprehensive list of raw materials for street-food suppliers
const RAW_MATERIALS_CATALOG = [
    // Vegetables & Produce (20)
    { name: 'Tomatoes', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 24 },
    { name: 'Onions', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 28 },
    { name: 'Potatoes', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 18 },
    { name: 'Green Chilies', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 45 },
    { name: 'Cabbage', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 22 },
    { name: 'Carrots', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 32 },
    { name: 'Garlic', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 130 },
    { name: 'Ginger', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 85 },
    { name: 'Lemon', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 60 },
    { name: 'Coriander', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 40 },
    { name: 'Capsicum', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 50 },
    { name: 'Mint', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 35 },
    { name: 'Cucumber', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 20 },
    { name: 'Beetroot', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 30 },
    { name: 'Cauliflower', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 28 },
    { name: 'Green Peas (Matar)', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 65 },
    { name: 'Spring Onion', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 45 },
    { name: 'Spinach (Palak)', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 25 },
    { name: 'Sweet Corn', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 55 },
    { name: 'Raw Banana', category: 'Vegetables & Herbs', unit: 'kg', basePrice: 30 },

    // Dairy & Poultry (12)
    { name: 'Paneer', category: 'Dairy & Poultry', unit: 'kg', basePrice: 340 },
    { name: 'Cheese', category: 'Dairy & Poultry', unit: 'kg', basePrice: 380 },
    { name: 'Butter', category: 'Dairy & Poultry', unit: 'kg', basePrice: 480 },
    { name: 'Milk', category: 'Dairy & Poultry', unit: 'Litre', basePrice: 64 },
    { name: 'Eggs', category: 'Dairy & Poultry', unit: 'Tray (30 pcs)', basePrice: 180 },
    { name: 'Chicken', category: 'Dairy & Poultry', unit: 'kg', basePrice: 220 },
    { name: 'Curd', category: 'Dairy & Poultry', unit: 'kg', basePrice: 70 },
    { name: 'Fresh Cream', category: 'Dairy & Poultry', unit: 'Litre', basePrice: 210 },
    { name: 'Ghee', category: 'Dairy & Poultry', unit: 'kg', basePrice: 580 },
    { name: 'Khoya / Mawa', category: 'Dairy & Poultry', unit: 'kg', basePrice: 360 },
    { name: 'Condensed Milk', category: 'Dairy & Poultry', unit: 'Can', basePrice: 140 },
    { name: 'Buttermilk (Chaas)', category: 'Dairy & Poultry', unit: 'Litre', basePrice: 40 },

    // Staples & Flours (18)
    { name: 'Basmati Rice', category: 'Staples & Flours', unit: 'kg', basePrice: 85 },
    { name: 'Jeera Rice', category: 'Staples & Flours', unit: 'kg', basePrice: 58 },
    { name: 'Wheat Flour', category: 'Staples & Flours', unit: 'kg', basePrice: 36 },
    { name: 'Maida', category: 'Staples & Flours', unit: 'kg', basePrice: 32 },
    { name: 'Besan', category: 'Staples & Flours', unit: 'kg', basePrice: 78 },
    { name: 'Toor Dal', category: 'Staples & Flours', unit: 'kg', basePrice: 145 },
    { name: 'Moong Dal', category: 'Staples & Flours', unit: 'kg', basePrice: 110 },
    { name: 'Chana Dal', category: 'Staples & Flours', unit: 'kg', basePrice: 82 },
    { name: 'Urad Dal', category: 'Staples & Flours', unit: 'kg', basePrice: 125 },
    { name: 'Cooking Oil', category: 'Staples & Flours', unit: 'Litre', basePrice: 115 },
    { name: 'Mustard Oil', category: 'Staples & Flours', unit: 'Litre', basePrice: 140 },
    { name: 'Sugar', category: 'Staples & Flours', unit: 'kg', basePrice: 42 },
    { name: 'Salt', category: 'Staples & Flours', unit: 'kg', basePrice: 20 },
    { name: 'Suji / Rava', category: 'Staples & Flours', unit: 'kg', basePrice: 38 },
    { name: 'Poha', category: 'Staples & Flours', unit: 'kg', basePrice: 48 },
    { name: 'Jaggery (Gud)', category: 'Staples & Flours', unit: 'kg', basePrice: 55 },
    { name: 'Corn Flour', category: 'Staples & Flours', unit: 'kg', basePrice: 50 },
    { name: 'Sabudana', category: 'Staples & Flours', unit: 'kg', basePrice: 80 },

    // Spices & Condiments (15)
    { name: 'Red Chili Powder', category: 'Spices & Condiments', unit: 'kg', basePrice: 240 },
    { name: 'Turmeric', category: 'Spices & Condiments', unit: 'kg', basePrice: 160 },
    { name: 'Garam Masala', category: 'Spices & Condiments', unit: 'kg', basePrice: 380 },
    { name: 'Cumin', category: 'Spices & Condiments', unit: 'kg', basePrice: 320 },
    { name: 'Black Pepper', category: 'Spices & Condiments', unit: 'kg', basePrice: 650 },
    { name: 'Coriander Powder', category: 'Spices & Condiments', unit: 'kg', basePrice: 180 },
    { name: 'Chaat Masala', category: 'Spices & Condiments', unit: 'kg', basePrice: 220 },
    { name: 'Pav Bhaji Masala', category: 'Spices & Condiments', unit: 'kg', basePrice: 280 },
    { name: 'Amchur Powder', category: 'Spices & Condiments', unit: 'kg', basePrice: 210 },
    { name: 'Kala Namak', category: 'Spices & Condiments', unit: 'kg', basePrice: 45 },
    { name: 'Kasuri Methi', category: 'Spices & Condiments', unit: 'kg', basePrice: 300 },
    { name: 'Hing (Asafoetida)', category: 'Spices & Condiments', unit: '100g', basePrice: 180 },
    { name: 'Mustard Seeds (Rai)', category: 'Spices & Condiments', unit: 'kg', basePrice: 90 },
    { name: 'Cardamom (Elaichi)', category: 'Spices & Condiments', unit: '100g', basePrice: 260 },
    { name: 'Biryani Masala', category: 'Spices & Condiments', unit: 'kg', basePrice: 340 },

    // Sauces & Dips (10)
    { name: 'Soy Sauce', category: 'Sauces & Dips', unit: 'Litre', basePrice: 85 },
    { name: 'Chili Sauce', category: 'Sauces & Dips', unit: 'Litre', basePrice: 75 },
    { name: 'Tomato Ketchup', category: 'Sauces & Dips', unit: 'kg', basePrice: 65 },
    { name: 'Mayonnaise', category: 'Sauces & Dips', unit: 'kg', basePrice: 140 },
    { name: 'Vinegar', category: 'Sauces & Dips', unit: 'Litre', basePrice: 40 },
    { name: 'Schezwan Sauce', category: 'Sauces & Dips', unit: 'kg', basePrice: 160 },
    { name: 'Green Mint Chutney', category: 'Sauces & Dips', unit: 'kg', basePrice: 90 },
    { name: 'Imli Chutney', category: 'Sauces & Dips', unit: 'kg', basePrice: 110 },
    { name: 'Garlic Dip', category: 'Sauces & Dips', unit: 'kg', basePrice: 180 },
    { name: 'Cheese Sauce', category: 'Sauces & Dips', unit: 'kg', basePrice: 220 },

    // Bakery & Ready Foods (12)
    { name: 'Bread', category: 'Bakery & Ready Foods', unit: 'Packet', basePrice: 35 },
    { name: 'Pav', category: 'Bakery & Ready Foods', unit: 'Ladi (12 pcs)', basePrice: 30 },
    { name: 'Burger Buns', category: 'Bakery & Ready Foods', unit: 'Pack (6 pcs)', basePrice: 45 },
    { name: 'Noodles', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 55 },
    { name: 'Pasta', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 75 },
    { name: 'Peanuts', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 110 },
    { name: 'Soya Chunks', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 95 },
    { name: 'Frozen Fries', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 130 },
    { name: 'Momo Wrappers', category: 'Bakery & Ready Foods', unit: 'Packet', basePrice: 40 },
    { name: 'Samosa Sheets', category: 'Bakery & Ready Foods', unit: 'Packet', basePrice: 50 },
    { name: 'Pizza Base', category: 'Bakery & Ready Foods', unit: 'Pack (4 pcs)', basePrice: 40 },
    { name: 'Papad', category: 'Bakery & Ready Foods', unit: 'kg', basePrice: 160 },

    // Packaging Supplies (10)
    { name: 'Paper Plates', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 85 },
    { name: 'Tissue Paper', category: 'Packaging Supplies', unit: 'Pack (200 sheets)', basePrice: 45 },
    { name: 'Plastic Spoons', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 35 },
    { name: 'Wooden Forks', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 60 },
    { name: 'Foil Containers', category: 'Packaging Supplies', unit: 'Pack (50 pcs)', basePrice: 120 },
    { name: 'Takeaway Bags', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 90 },
    { name: 'Paper Cups', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 50 },
    { name: 'Cling Film', category: 'Packaging Supplies', unit: 'Roll', basePrice: 150 },
    { name: 'Aluminum Foil', category: 'Packaging Supplies', unit: 'Roll', basePrice: 180 },
    { name: 'Straws (Paper)', category: 'Packaging Supplies', unit: 'Pack (100 pcs)', basePrice: 40 },

    // Fuel & Utilities (5)
    { name: 'LPG Commercial Cylinder', category: 'Fuel & Utilities', unit: '19kg Refill', basePrice: 1750 },
    { name: 'Charcoal Briquettes', category: 'Fuel & Utilities', unit: '10kg Bag', basePrice: 350 },
    { name: 'Dishwashing Gel', category: 'Fuel & Utilities', unit: '5L Can', basePrice: 280 },
    { name: 'Floor Sanitizer', category: 'Fuel & Utilities', unit: '5L Can', basePrice: 240 },
    { name: 'Scrub Pads', category: 'Fuel & Utilities', unit: 'Pack (10 pcs)', basePrice: 60 }
];

async function seed100PlusAllTables() {
    console.log('🌱 Starting Enterprise Seeding of 100+ Records Across ALL Tables...');
    const client = new MongoClient(MONGO_URL);
    await client.connect();
    const db = client.db(DB_NAME);

    const defaultPasswordHash = await bcrypt.hash('Password@123', 12);

    // -------------------------------------------------------------
    // 1. Seed 30 Suppliers
    // -------------------------------------------------------------
    const suppliersColl = db.collection('suppliers');
    await suppliersColl.deleteMany({});

    const supplierNames = [
        'Sharma Spices Depot', 'Mehta Veggie Hub', 'Kapoor Dairy Supplies', 'Gupta Grains & Flour',
        'Patel Oils & Fats', 'Joshi Eco Packaging', 'Verma Sauces & Dips', 'Agarwal Fuel & Gas',
        'Bhatia Essentials', 'Roy Farm Fresh', 'Saxena Cheese & Butter', 'Malhotra Herb & Spice',
        'Singh Bio Containers', 'Reddy Edible Oils', 'Choudhary Produce', 'Kulkarni Dairy Farm',
        'Bansal Grain Mart', 'Trivedi Condiments', 'Deshmukh Organics', 'Narang Packaging',
        'Rao Cold Storage', 'Puri Bakers Supply', 'Iyer Spice Craft', 'Menon Oil Mills',
        'Sethi Frozen Foods', 'Jain Wholesale Mart', 'Dutta Poultry & Dairy', 'Gill Grains Depot',
        'Mukherjee Veggie Zone', 'Qureshi Meat & Dairy'
    ];

    const suppliersData = supplierNames.map((name, i) => {
        const phone = `9876543${(200 + i).toString().padStart(3, '0')}`;
        return {
            name: `Supplier Agent #${i + 1}`,
            shopname: name,
            phone: phone,
            email: `supplier${i + 1}@streeteats.com`,
            category: RAW_MATERIALS_CATALOG[i % RAW_MATERIALS_CATALOG.length].category,
            trustScore: Math.floor(Math.random() * 20) + 80, // 80 to 100
            totalOrders: Math.floor(Math.random() * 200) + 50,
            grievances: Math.floor(Math.random() * 3),
            verified: true,
            isSuspended: false,
            password: defaultPasswordHash,
            role: 'supplier',
            gst: `27AAAAA${1000 + i}A1Z5`,
            address: `Gate ${i + 1}, Wholesale Mandi, Industrial Sector ${Math.floor(i / 3) + 1}`,
            city: 'Mumbai',
            area: `Sector ${i + 1}`,
            createdAt: new Date(Date.now() - (i * 24 * 60 * 60 * 1000))
        };
    });

    await suppliersColl.insertMany(suppliersData);
    console.log(`✅ Seeded ${suppliersData.length} Suppliers.`);

    // -------------------------------------------------------------
    // 2. Seed 30 Vendors
    // -------------------------------------------------------------
    const vendorsColl = db.collection('vendors');
    await vendorsColl.deleteMany({});

    const vendorNames = [
        'Ravi Momos & Chinese', 'Suresh Pav Bhaji Express', 'Pooja Golgappa Chaat', 'Mahesh Chole Bhature',
        'Vijay South Indian Dosa', 'Dinesh Samosa Point', 'Kavita Tea & Bun Maska', 'Pillai Kerala Roll Center',
        'Santosh Litti Chokha', 'Ganesh Vada Pav Center', 'Alok Kebab & Paratha', 'Deepa Sandwich & Shakes',
        'Bombay Kathi Roll Hub', 'Sunita Paratha Gali', 'Khan Biryani Stall', 'Anand Juice & Shake Bar',
        'Pappu Dabba Service', 'Manoj Frankie Station', 'Babu Omelette Center', 'Raju Fried Rice Express',
        'Balaji Tiffin Center', 'Kalyan Bhel Puri Center', 'Shiva Chowmein Hub', 'Farhan Shawarma Roll',
        'Guru Kripa Sweet Mart', 'Nanda Misal Pav Spot', 'Laxmi Idli Sambhar', 'Tinku Maggi Point',
        'Sardar Ji Kulcha Land', 'Chotu Fast Food Corner'
    ];

    const vendorsData = vendorNames.map((name, i) => {
        const phone = `9123456${(700 + i).toString().padStart(3, '0')}`;
        return {
            name: `Vendor Owner #${i + 1}`,
            stallName: name,
            phone: phone,
            email: `vendor${i + 1}@streeteats.com`,
            location: `Stall ${i + 101}, Food Street Plaza`,
            verified: true,
            isActive: true,
            password: defaultPasswordHash,
            role: 'vendor',
            createdAt: new Date(Date.now() - (i * 24 * 60 * 60 * 1000))
        };
    });

    await vendorsColl.insertMany(vendorsData);
    console.log(`✅ Seeded ${vendorsData.length} Vendors.`);

    // -------------------------------------------------------------
    // 3. Seed 120 Master Products
    // -------------------------------------------------------------
    const masterColl = db.collection('masterProducts');
    await masterColl.deleteMany({});

    const masterProductsData = RAW_MATERIALS_CATALOG.map((mat, i) => ({
        name: mat.name,
        category: mat.category,
        subcategory: 'Raw Material',
        unit: mat.unit,
        description: `High quality commercial grade ${mat.name} for street food vendors.`,
        basePrice: mat.basePrice,
        createdAt: new Date(),
        updatedAt: new Date()
    }));

    await masterColl.insertMany(masterProductsData);
    console.log(`✅ Seeded ${masterProductsData.length} Master Products.`);

    // -------------------------------------------------------------
    // 4. Seed 300+ Raw Material Inventory Items (across all Suppliers)
    // -------------------------------------------------------------
    const inventoryColl = db.collection('inventoryItems');
    await inventoryColl.deleteMany({});

    const inventoryItemsData = [];

    // Each supplier gets 10 to 12 raw materials
    for (let i = 0; i < suppliersData.length; i++) {
        const supplier = suppliersData[i];
        
        // Pick materials relevant to category plus common ingredients
        const availableMats = RAW_MATERIALS_CATALOG.filter((m, idx) => 
            m.category === supplier.category || (idx + i) % 3 === 0
        );

        for (const mat of availableMats) {
            // Price variation (-10% to +15% per supplier)
            const priceVariation = Math.floor(mat.basePrice * (Math.random() * 0.25 - 0.10));
            const finalPrice = Math.max(1, mat.basePrice + priceVariation);

            inventoryItemsData.push({
                phone: supplier.phone,
                shopname: supplier.shopname,
                gst: supplier.gst,
                name: mat.name,
                category: mat.category,
                price: finalPrice,
                unit: mat.unit,
                stock: Math.floor(Math.random() * 500) + 100, // stock 100-600
                minOrder: Math.floor(Math.random() * 5) + 1,
                discountThreshold: 50,
                discountRate: 5,
                createdAt: new Date(Date.now() - Math.floor(Math.random() * 30) * 24 * 60 * 60 * 1000)
            });
        }
    }

    await inventoryColl.insertMany(inventoryItemsData);
    console.log(`✅ Seeded ${inventoryItemsData.length} Raw Material Inventory Items for Suppliers.`);

    // -------------------------------------------------------------
    // 5. Seed 120 Orders
    // -------------------------------------------------------------
    const ordersColl = db.collection('orders');
    await ordersColl.deleteMany({});

    const orderStatuses = ['DELIVERED', 'ACCEPTED', 'PENDING', 'REJECTED'];
    const ordersData = [];

    for (let i = 0; i < 120; i++) {
        const vendor = vendorsData[i % vendorsData.length];
        const supplier = suppliersData[i % suppliersData.length];

        const numItems = Math.floor(Math.random() * 4) + 1;
        const items = [];
        let subtotal = 0;

        for (let j = 0; j < numItems; j++) {
            const rawMat = RAW_MATERIALS_CATALOG[(i + j) % RAW_MATERIALS_CATALOG.length];
            const qty = Math.floor(Math.random() * 15) + 2;
            const price = rawMat.basePrice;
            const total = qty * price;
            subtotal += total;

            items.push({
                itemId: `mat_${i}_${j}`,
                name: rawMat.name,
                quantity: qty,
                price: price,
                unit: rawMat.unit,
                total: total
            });
        }

        const status = orderStatuses[i % orderStatuses.length];
        const daysAgo = Math.floor(Math.random() * 45);
        const orderDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

        ordersData.push({
            orderId: `ORD_${Date.now()}_${i}`,
            vendorPhone: vendor.phone,
            vendorName: vendor.name,
            vendorStall: vendor.stallName,
            supplierPhone: supplier.phone,
            supplierName: supplier.shopname,
            items: items,
            subtotal: subtotal,
            totalAmount: subtotal,
            status: status,
            paymentStatus: status === 'DELIVERED' ? 'PAID' : 'PENDING',
            deliveryGrievance: status === 'REJECTED' || (status === 'DELIVERED' && Math.random() < 0.1),
            grievanceDetails: (status === 'REJECTED' || Math.random() < 0.1) ? 'Weight discrepancy or delivery delay' : null,
            createdAt: orderDate,
            updatedAt: orderDate
        });
    }

    await ordersColl.insertMany(ordersData);
    console.log(`✅ Seeded ${ordersData.length} Orders.`);

    // -------------------------------------------------------------
    // 6. Seed 100 Audit Logs
    // -------------------------------------------------------------
    const auditColl = db.collection('auditLogs');
    await auditColl.deleteMany({});

    const actions = [
        'USER_LOGIN', 'USER_VERIFY', 'RAZORPAY_PAYMENT_VERIFY', 
        'INVENTORY_STOCK_UPDATE', 'SUPPLIER_SUSPEND_TOGGLE', 'ORDER_STATUS_UPDATE'
    ];

    const auditData = [];
    for (let i = 0; i < 100; i++) {
        const action = actions[i % actions.length];
        const user = suppliersData[i % suppliersData.length];
        const daysAgo = Math.floor(Math.random() * 30);
        const logDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

        auditData.push({
            userId: user.phone,
            userRole: user.role,
            action: action,
            targetResource: `/api/${action.toLowerCase()}`,
            details: {
                message: `Audit trace entry #${i + 1} for ${action}`,
                status: 'SUCCESS',
                ip: `192.168.1.${(i % 50) + 10}`
            },
            ip: `192.168.1.${(i % 50) + 10}`,
            timestamp: logDate
        });
    }

    await auditColl.insertMany(auditData);
    console.log(`✅ Seeded ${auditData.length} Audit Logs.`);

    const totalCount = suppliersData.length + vendorsData.length + masterProductsData.length + inventoryItemsData.length + ordersData.length + auditData.length;
    console.log(`\n🎉 ENTERPRISE SEEDING COMPLETE: Inserted total ${totalCount} records across all database tables!`);

    await client.close();
}

if (require.main === module) {
    seed100PlusAllTables().catch(err => {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    });
}

module.exports = { seed100PlusAllTables };
