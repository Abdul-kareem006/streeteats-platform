require('dotenv').config();
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = process.env.DB_NAME || 'streeteats';

// Standard categories
const CATEGORIES = [
    'Vegetables',
    'Grains & Flour',
    'Spices & Condiments',
    'Dairy',
    'Oil & Ghee',
    'Packaging & Paper',
    'Sauces & Condiments',
    'Fuel & Utilities'
];

async function seed200Elements() {
    console.log('🌱 Starting Seeding of 200+ Elements across all MongoDB Collections...');
    const client = new MongoClient(MONGO_URL);
    await client.connect();
    const db = client.db(DB_NAME);

    const defaultPasswordHash = await bcrypt.hash('Password@123', 12);

    // -------------------------------------------------------------
    // 1. Seed 15 Suppliers
    // -------------------------------------------------------------
    const suppliersColl = db.collection('suppliers');
    await suppliersColl.deleteMany({}); // Fresh start for clean audit environment

    const suppliersData = [
        { name: 'Rajesh Sharma', shopname: 'Sharma Wholesale Spices', phone: '9876543210', email: 'sharma.spices@example.com', category: 'Spices & Condiments', trustScore: 98, totalOrders: 145, grievances: 1, verified: true, isSuspended: false },
        { name: 'Vikram Mehta', shopname: 'Mehta Fresh Veggies', phone: '9876543211', email: 'mehta.veggies@example.com', category: 'Vegetables', trustScore: 95, totalOrders: 210, grievances: 3, verified: true, isSuspended: false },
        { name: 'Anil Kapoor', shopname: 'Kapoor Dairy Supplies', phone: '9876543212', email: 'kapoor.dairy@example.com', category: 'Dairy', trustScore: 92, totalOrders: 88, grievances: 2, verified: true, isSuspended: false },
        { name: 'Sanjay Gupta', shopname: 'Gupta Grain & Flour Traders', phone: '9876543213', email: 'gupta.grains@example.com', category: 'Grains & Flour', trustScore: 96, totalOrders: 175, grievances: 2, verified: true, isSuspended: false },
        { name: 'Ramesh Patel', shopname: 'Patel Oils & Fats Depot', phone: '9876543214', email: 'patel.oils@example.com', category: 'Oil & Ghee', trustScore: 99, totalOrders: 320, grievances: 0, verified: true, isSuspended: false },
        { name: 'Manoj Joshi', shopname: 'Joshi Eco Eco Packaging', phone: '9876543215', email: 'joshi.packaging@example.com', category: 'Packaging & Paper', trustScore: 90, totalOrders: 64, grievances: 1, verified: true, isSuspended: false },
        { name: 'Sunil Verma', shopname: 'Verma Sauces & Chutneys', phone: '9876543216', email: 'verma.sauces@example.com', category: 'Sauces & Condiments', trustScore: 94, totalOrders: 112, grievances: 2, verified: true, isSuspended: false },
        { name: 'Deepak Agarwal', shopname: 'Agarwal Gas & Fuel Hub', phone: '9876543217', email: 'agarwal.gas@example.com', category: 'Fuel & Utilities', trustScore: 100, totalOrders: 400, grievances: 0, verified: true, isSuspended: false },
        { name: 'Pankaj Bhatia', shopname: 'Bhatia Essentials Wholesale', phone: '9876543218', email: 'bhatia.essentials@example.com', category: 'Grains & Flour', trustScore: 89, totalOrders: 50, grievances: 2, verified: true, isSuspended: false },
        { name: 'Amit Roy', shopname: 'Roy Farm Produce', phone: '9876543219', email: 'roy.farms@example.com', category: 'Vegetables', trustScore: 97, totalOrders: 190, grievances: 1, verified: true, isSuspended: false },
        { name: 'Gaurav Saxena', shopname: 'Saxena Cheese & Butter Co', phone: '9876543220', email: 'saxena.dairy@example.com', category: 'Dairy', trustScore: 93, totalOrders: 76, grievances: 1, verified: true, isSuspended: false },
        { name: 'Nitin Malhotra', shopname: 'Malhotra Spices & Herbs', phone: '9876543221', email: 'malhotra.spices@example.com', category: 'Spices & Condiments', trustScore: 91, totalOrders: 95, grievances: 3, verified: true, isSuspended: false },
        { name: 'Karan Singh', shopname: 'Singh Bio Containers', phone: '9876543222', email: 'singh.bio@example.com', category: 'Packaging & Paper', trustScore: 88, totalOrders: 42, grievances: 1, verified: true, isSuspended: false },
        { name: 'Harish Reddy', shopname: 'Reddy Edible Oils', phone: '9876543223', email: 'reddy.oils@example.com', category: 'Oil & Ghee', trustScore: 97, totalOrders: 230, grievances: 1, verified: true, isSuspended: false },
        { name: 'Tarun Choudhary', shopname: 'Choudhary Fresh Onions & Potatoes', phone: '9876543224', email: 'choudhary.veggies@example.com', category: 'Vegetables', trustScore: 94, totalOrders: 160, grievances: 2, verified: true, isSuspended: false }
    ].map(s => ({
        ...s,
        password: defaultPasswordHash,
        role: 'supplier',
        gst: `27AAAAA${Math.floor(1000 + Math.random() * 9000)}A1Z5`,
        address: 'Market Yard, Sector 4, Commercial Hub',
        createdAt: new Date()
    }));

    await suppliersColl.insertMany(suppliersData);
    console.log(`✅ Seeded ${suppliersData.length} Suppliers.`);

    // -------------------------------------------------------------
    // 2. Seed 15 Vendors
    // -------------------------------------------------------------
    const vendorsColl = db.collection('vendors');
    await vendorsColl.deleteMany({});

    const vendorsData = [
        { name: 'Ravi Kumar', stallName: 'Ravi Momos & Chinese Corner', phone: '9123456780', email: 'ravi.momos@example.com', location: 'Connaught Place', verified: true, isActive: true },
        { name: 'Suresh Das', stallName: 'Suresh Pav Bhaji Express', phone: '9123456781', email: 'suresh.pavbhaji@example.com', location: 'Juhu Beach Stall 14', verified: true, isActive: true },
        { name: 'Pooja Rani', stallName: 'Pooja Golgappa Chaat Bhandar', phone: '9123456782', email: 'pooja.chaat@example.com', location: 'Sarojini Nagar Market', verified: true, isActive: true },
        { name: 'Mahesh Yadav', stallName: 'Mahesh Chole Bhature Hub', phone: '9123456783', email: 'mahesh.chole@example.com', location: 'Karol Bagh Metro Gate 2', verified: true, isActive: true },
        { name: 'Vijay Saini', stallName: 'Vijay South Indian Dosa Cart', phone: '9123456784', email: 'vijay.dosa@example.com', location: 'MG Road Metro Station', verified: true, isActive: true },
        { name: 'Dinesh Prasad', stallName: 'Dinesh Samosa & Kachori Point', phone: '9123456785', email: 'dinesh.samosa@example.com', location: 'Chandni Chowk Market', verified: true, isActive: true },
        { name: 'Kavita Devi', stallName: 'Kavita Tea & Bun Maska Stall', phone: '9123456786', email: 'kavita.tea@example.com', location: 'Cyber City Footbridge', verified: true, isActive: true },
        { name: 'Rajesh Pillai', stallName: 'Pillai Kerala Roll Center', phone: '9123456787', email: 'pillai.rolls@example.com', location: 'Indiranagar 100ft Road', verified: true, isActive: true },
        { name: 'Santosh Mishra', stallName: 'Santosh Litti Chokha Corner', phone: '9123456788', email: 'santosh.litti@example.com', location: 'Patna Junction Gate 1', verified: true, isActive: true },
        { name: 'Ganesh Shinde', stallName: 'Ganesh Vada Pav Center', phone: '9123456789', email: 'ganesh.vadapav@example.com', location: 'Dadar Station West', verified: true, isActive: true },
        { name: 'Alok Nath', stallName: 'Alok Kebab & Paratha Roll', phone: '9123456790', email: 'alok.kebabs@example.com', location: 'Aminabad Chowk', verified: true, isActive: true },
        { name: 'Deepa Naik', stallName: 'Deepa Sandwich & Shake Corner', phone: '9123456791', email: 'deepa.shakes@example.com', location: 'FC Road Campus', verified: true, isActive: true },
        { name: 'Rohan Shah', stallName: 'Bombay Kathi Roll Hub', phone: '9123456792', email: 'rohan.rolls@example.com', location: 'Bandra Bandstand', verified: true, isActive: true },
        { name: 'Sunita Sharma', stallName: 'Sunita Paratha Gali', phone: '9123456793', email: 'sunita.paratha@example.com', location: 'Old City Gate', verified: true, isActive: true },
        { name: 'Imran Khan', stallName: 'Khan Biryani & Seekh Stall', phone: '9123456794', email: 'imran.biryani@example.com', location: 'Charminar Plaza', verified: true, isActive: true }
    ].map(v => ({
        ...v,
        password: defaultPasswordHash,
        role: 'vendor',
        createdAt: new Date()
    }));

    await vendorsColl.insertMany(vendorsData);
    console.log(`✅ Seeded ${vendorsData.length} Vendors.`);

    // -------------------------------------------------------------
    // 3. Seed 60 Master Products
    // -------------------------------------------------------------
    const masterColl = db.collection('masterProducts');
    await masterColl.deleteMany({});

    const masterProductsData = [
        // Vegetables (10)
        { name: 'Fresh Red Tomatoes', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'RIPE & juicy tomatoes for curry & sauce base' },
        { name: 'Grade-A Red Onions', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Pungent firm red onions for gravy & frying' },
        { name: 'Jyoti Starchy Potatoes', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Starchy potatoes best for samosas & fries' },
        { name: 'Green Chillies (Dark)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Spicy dark green chillies' },
        { name: 'Fresh Coriander Bunch', category: 'Vegetables', subcategory: 'Leafy Greens', unit: 'kg', description: 'Fresh aromatic cilantro leaves' },
        { name: 'Ginger Root (Fresh)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Washed juicy ginger roots' },
        { name: 'Garlic Bulbs (Desi)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Aromatic small bulb Indian garlic' },
        { name: 'Green Capsicum (Bell Pepper)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Crisp green capsicums for chowmein & rolls' },
        { name: 'Cabbage (Green)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Tight green cabbage heads for momos & stuffing' },
        { name: 'Carrots (Red Orange)', category: 'Vegetables', subcategory: 'Fresh Produce', unit: 'kg', description: 'Sweet crunchy carrots' },

        // Grains & Flour (10)
        { name: 'Chakki Fresh Wheat Flour (Atta)', category: 'Grains & Flour', subcategory: 'Flour', unit: 'kg', description: '100% whole wheat flour for rotis & puri' },
        { name: 'Fine All-Purpose Flour (Maida)', category: 'Grains & Flour', subcategory: 'Flour', unit: 'kg', description: 'Refined flour for naan, bhatura & momos' },
        { name: 'Basmati Rice (Extra Long Grain)', category: 'Grains & Flour', subcategory: 'Rice', unit: 'kg', description: 'Aromatic rice for biryani & fried rice' },
        { name: 'Sona Masoori Rice', category: 'Grains & Flour', subcategory: 'Rice', unit: 'kg', description: 'Lightweight rice for daily meals & meals' },
        { name: 'Gram Flour (Besan)', category: 'Grains & Flour', subcategory: 'Flour', unit: 'kg', description: 'Pure chana dal besan for pakodas & kadhi' },
        { name: 'Semolina (Suji/Rava)', category: 'Grains & Flour', subcategory: 'Grains', unit: 'kg', description: 'Coarse suji for halwa, bhatura & crispy coating' },
        { name: 'Flattened Rice (Poha - Thick)', category: 'Grains & Flour', subcategory: 'Grains', unit: 'kg', description: 'Thick poha for breakfast snacks' },
        { name: 'Chana Dal (Bengal Gram)', category: 'Grains & Flour', subcategory: 'Pulses', unit: 'kg', description: 'Polished yellow chana dal' },
        { name: 'Toor Dal (Arhar Dal)', category: 'Grains & Flour', subcategory: 'Pulses', unit: 'kg', description: 'Premium unpolished toor dal' },
        { name: 'White Matar (Dried Peas)', category: 'Grains & Flour', subcategory: 'Pulses', unit: 'kg', description: 'Dry white peas for kulcha matar' },

        // Spices & Condiments (10)
        { name: 'Kashmiri Red Chilli Powder', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'Vibrant red color low heat chilli powder' },
        { name: 'Turmeric Powder (Haldi)', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'High curcumin golden turmeric powder' },
        { name: 'Coriander Powder (Dhania)', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'Freshly ground aromatic coriander' },
        { name: 'Garam Masala Special Blend', category: 'Spices & Condiments', subcategory: 'Spice Mix', unit: 'kg', description: 'Whole spice roasted blend' },
        { name: 'Cumin Seeds (Jeera Whole)', category: 'Spices & Condiments', subcategory: 'Whole Spices', unit: 'kg', description: 'Cleaned dark jeera seeds' },
        { name: 'Chaat Masala Powder', category: 'Spices & Condiments', subcategory: 'Spice Mix', unit: 'kg', description: 'Tangy seasoning for street food' },
        { name: 'Pav Bhaji Masala', category: 'Spices & Condiments', subcategory: 'Spice Mix', unit: 'kg', description: 'Authentic Mumbai style bhaji masala' },
        { name: 'Black Salt (Kala Namak)', category: 'Spices & Condiments', subcategory: 'Salt & Seasoning', unit: 'kg', description: 'Fine black salt for chaat & drinks' },
        { name: 'Black Pepper Powder', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'Sharp ground Malabar pepper' },
        { name: 'Amchur Powder (Dry Mango)', category: 'Spices & Condiments', subcategory: 'Ground Spices', unit: 'kg', description: 'Sour tangy dried mango powder' },

        // Dairy (6)
        { name: 'Fresh Cottage Cheese (Paneer Block)', category: 'Dairy', subcategory: 'Fresh Dairy', unit: 'kg', description: 'Soft high-protein malai paneer' },
        { name: 'Commercial Butter (Unsalted/Salted)', category: 'Dairy', subcategory: 'Processed Dairy', unit: 'kg', description: 'Rich creamy butter blocks for pav bhaji' },
        { name: 'Processed Cheese Slices / Block', category: 'Dairy', subcategory: 'Processed Dairy', unit: 'kg', description: 'Easy melt cheese for sandwiches & dosa' },
        { name: 'Fresh Curd / Dahi (Bucket 5kg)', category: 'Dairy', subcategory: 'Fresh Dairy', unit: 'Bucket', description: 'Thick creamy curd for dahi bhalla & lassi' },
        { name: 'Full Cream Milk (5 Litre Pack)', category: 'Dairy', subcategory: 'Milk', unit: 'Pack', description: '6% fat milk for tea & sweets' },
        { name: 'Fresh Cream (1L Pack)', category: 'Dairy', subcategory: 'Fresh Dairy', unit: 'Pack', description: 'Rich cooking cream for gravies' },

        // Oil & Ghee (6)
        { name: 'Refined Sunflower Oil (15L Tin)', category: 'Oil & Ghee', subcategory: 'Refined Oil', unit: 'Tin', description: 'Light non-sticky deep frying oil' },
        { name: 'Mustard Oil (Kachi Ghani 15L)', category: 'Oil & Ghee', subcategory: 'Mustard Oil', unit: 'Tin', description: 'Pungent cold pressed mustard oil' },
        { name: 'Pure Desi Cow Ghee (1kg Pack)', category: 'Oil & Ghee', subcategory: 'Ghee', unit: 'kg', description: 'Aromatic pure ghee for sweets & parathas' },
        { name: 'Refined Soyabean Oil (15L Tin)', category: 'Oil & Ghee', subcategory: 'Refined Oil', unit: 'Tin', description: 'High smoke point oil' },
        { name: 'Palm Oil Commercial (15L Tin)', category: 'Oil & Ghee', subcategory: 'Refined Oil', unit: 'Tin', description: 'Economical deep frying medium' },
        { name: 'Vanaspati Ghee (15kg Pack)', category: 'Oil & Ghee', subcategory: 'Vanaspati', unit: 'Pack', description: 'Hydrogenated vegetable fat for frying' },

        // Packaging & Paper (10)
        { name: 'Biodegradable Paper Bowls (250ml x 100)', category: 'Packaging & Paper', subcategory: 'Disposables', unit: 'Pack', description: 'Leak proof eco friendly bowls' },
        { name: 'Paper Tea Cups (100ml x 100)', category: 'Packaging & Paper', subcategory: 'Disposables', unit: 'Pack', description: 'Thermal insulated paper cups' },
        { name: 'Food Grade Aluminum Foil Roll (1kg)', category: 'Packaging & Paper', subcategory: 'Wrapping', unit: 'Roll', description: 'Thick foil roll for wrapping rolls & parathas' },
        { name: 'Areca Leaf Plates 9 Inch (Pack of 50)', category: 'Packaging & Paper', subcategory: 'Disposables', unit: 'Pack', description: 'Sturdy natural leaf plates' },
        { name: 'Plastic Carry Bags (Compostable x 100)', category: 'Packaging & Paper', subcategory: 'Bags', unit: 'Pack', description: 'Government approved compostable bags' },
        { name: 'Wooden Spoons & Forks (Pack of 100)', category: 'Packaging & Paper', subcategory: 'Cutlery', unit: 'Pack', description: 'Smooth eco friendly wooden cutlery' },
        { name: 'Tissue Paper Napkins (Pack of 200)', category: 'Packaging & Paper', subcategory: 'Napkins', unit: 'Pack', description: 'Soft absorbent 2-ply napkins' },
        { name: 'Burger & Wrap Wrapping Paper (500 sheets)', category: 'Packaging & Paper', subcategory: 'Wrapping', unit: 'Pack', description: 'Greaseproof printed wrap paper' },
        { name: 'Meal Tray 4-Compartment (Pack of 50)', category: 'Packaging & Paper', subcategory: 'Disposables', unit: 'Pack', description: 'CPET heavy meal boxes with lid' },
        { name: 'Printed Paper Bags for Takeaway (100 pcs)', category: 'Packaging & Paper', subcategory: 'Bags', unit: 'Pack', description: 'Kraft paper brown carry bags' },

        // Sauces & Condiments (8)
        { name: 'Tomato Ketchup Commercial (5kg Pillow Pack)', category: 'Sauces & Condiments', subcategory: 'Sauces', unit: 'Pack', description: 'Tangy red tomato ketchup' },
        { name: 'Red Chilli Sauce (5kg Pack)', category: 'Sauces & Condiments', subcategory: 'Sauces', unit: 'Pack', description: 'Spicy chili sauce for momos & noodles' },
        { name: 'Green Chilli Sauce (5kg Pack)', category: 'Sauces & Condiments', subcategory: 'Sauces', unit: 'Pack', description: 'Zesty green sauce' },
        { name: 'Dark Soy Sauce (5 Litre Bottle)', category: 'Sauces & Condiments', subcategory: 'Sauces', unit: 'Bottle', description: 'Rich Chinese cooking soy sauce' },
        { name: 'Eggless Mayonnaise (1kg Pouch)', category: 'Sauces & Condiments', subcategory: 'Dips', unit: 'Pouch', description: 'Creamy mayonnaise for rolls & burgers' },
        { name: 'Schezwan Sauce (1kg Tub)', category: 'Sauces & Condiments', subcategory: 'Sauces', unit: 'Tub', description: 'Fiery garlic chili Chinese sauce' },
        { name: 'Imli Chutney (Tamarind Pack 2kg)', category: 'Sauces & Condiments', subcategory: 'Chutney', unit: 'Pack', description: 'Sweet & sour chutney for chaat' },
        { name: 'Green Mint Chutney (1kg Pack)', category: 'Sauces & Condiments', subcategory: 'Chutney', unit: 'Pack', description: 'Fresh pudina coriander chutney' },

        // Fuel & Utilities (6)
        { name: 'Commercial Gas Cylinder (19kg refill)', category: 'Fuel & Utilities', subcategory: 'Gas', unit: 'Cylinder', description: 'Blue Commercial LPG Refill' },
        { name: 'Coal Charcoal Briquettes (10kg Bag)', category: 'Fuel & Utilities', subcategory: 'Coal', unit: 'Bag', description: 'Smokeless barbecue charcoal for kebabs' },
        { name: 'Disinfectant Floor Cleaner (5L Jug)', category: 'Fuel & Utilities', subcategory: 'Cleaning', unit: 'Jug', description: 'Pine fragrance kitchen surface sanitizer' },
        { name: 'Liquid Dishwashing Gel (5L Jug)', category: 'Fuel & Utilities', subcategory: 'Cleaning', unit: 'Jug', description: 'Heavy grease cutter dish gel' },
        { name: 'Heavy Duty Scrub Sponges (Pack of 10)', category: 'Fuel & Utilities', subcategory: 'Cleaning', unit: 'Pack', description: 'Scour pads for utensils' },
        { name: 'Hand Wash Liquid Soap (5L Bottle)', category: 'Fuel & Utilities', subcategory: 'Sanitization', unit: 'Bottle', description: 'Antibacterial hand hygiene gel' }
    ].map(p => ({
        ...p,
        createdAt: new Date(),
        updatedAt: new Date()
    }));

    await masterColl.insertMany(masterProductsData);
    console.log(`✅ Seeded ${masterProductsData.length} Master Products.`);

    // -------------------------------------------------------------
    // 4. Seed 75 Inventory Items across Suppliers
    // -------------------------------------------------------------
    const inventoryColl = db.collection('inventoryItems');
    await inventoryColl.deleteMany({});

    const inventoryItemsData = [];
    const masterList = await masterColl.find({}).toArray();

    // Map each supplier to appropriate category items
    for (const supplier of suppliersData) {
        const matchingMaster = masterList.filter(m => m.category === supplier.category || Math.random() > 0.5);
        const selectedMaster = matchingMaster.slice(0, 5); // Pick 5 items per supplier

        for (const masterItem of selectedMaster) {
            const basePrice = Math.floor(Math.random() * 200) + 20;
            inventoryItemsData.push({
                phone: supplier.phone,
                shopname: supplier.shopname,
                gst: supplier.gst,
                productId: masterItem._id,
                name: masterItem.name,
                category: masterItem.category,
                price: basePrice,
                unit: masterItem.unit,
                stock: Math.floor(Math.random() * 400) + 50,
                minOrder: Math.floor(Math.random() * 5) + 1,
                discountThreshold: 50,
                discountRate: 5, // 5% bulk discount
                createdAt: new Date()
            });
        }
    }

    await inventoryColl.insertMany(inventoryItemsData);
    console.log(`✅ Seeded ${inventoryItemsData.length} Inventory Items.`);

    // -------------------------------------------------------------
    // 5. Seed 50 Historical & Active Orders
    // -------------------------------------------------------------
    const ordersColl = db.collection('orders');
    await ordersColl.deleteMany({});

    const statuses = ['DELIVERED', 'ACCEPTED', 'PENDING', 'REJECTED'];
    const ordersData = [];

    for (let i = 0; i < 50; i++) {
        const vendor = vendorsData[i % vendorsData.length];
        const supplier = suppliersData[i % suppliersData.length];

        const numItems = Math.floor(Math.random() * 3) + 1;
        const items = [];
        let totalAmount = 0;

        for (let j = 0; j < numItems; j++) {
            const qty = Math.floor(Math.random() * 10) + 2;
            const price = Math.floor(Math.random() * 150) + 30;
            const itemTotal = qty * price;
            totalAmount += itemTotal;

            items.push({
                itemId: `item_seed_${i}_${j}`,
                name: `Raw Ingredient #${j + 1} (${supplier.category})`,
                quantity: qty,
                price: price,
                total: itemTotal
            });
        }

        const status = statuses[i % statuses.length];
        const daysAgo = Math.floor(Math.random() * 30);
        const orderDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

        ordersData.push({
            vendorPhone: vendor.phone,
            vendorName: vendor.name,
            vendorStall: vendor.stallName,
            supplierPhone: supplier.phone,
            supplierName: supplier.shopname,
            items: items,
            totalAmount: totalAmount,
            status: status,
            paymentStatus: status === 'DELIVERED' ? 'PAID' : 'PENDING',
            deliveryGrievance: status === 'REJECTED' || (status === 'DELIVERED' && Math.random() < 0.15),
            grievanceDetails: (status === 'REJECTED' || Math.random() < 0.15) ? 'Minor packaging tear or weight discrepancy reported.' : null,
            createdAt: orderDate,
            updatedAt: orderDate
        });
    }

    await ordersColl.insertMany(ordersData);
    console.log(`✅ Seeded ${ordersData.length} Orders.`);

    // -------------------------------------------------------------
    // 6. Seed 25 Audit Logs
    // -------------------------------------------------------------
    const auditColl = db.collection('auditLogs');
    await auditColl.deleteMany({});

    const actions = ['USER_VERIFY', 'USER_LOGIN', 'RAZORPAY_PAYMENT_VERIFY', 'SUPPLIER_SUSPEND_TOGGLE', 'INVENTORY_STOCK_UPDATE'];
    const auditData = [];

    for (let i = 0; i < 25; i++) {
        const action = actions[i % actions.length];
        const user = suppliersData[i % suppliersData.length];
        const daysAgo = Math.floor(Math.random() * 10);
        const logDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

        auditData.push({
            userId: user.phone,
            userRole: user.role,
            action: action,
            targetResource: `/api/${action.toLowerCase()}`,
            details: {
                message: `Audit entry #${i + 1} for ${action}`,
                status: 'SUCCESS',
                ip: `192.168.1.${10 + i}`
            },
            ip: `192.168.1.${10 + i}`,
            timestamp: logDate
        });
    }

    await auditColl.insertMany(auditData);
    console.log(`✅ Seeded ${auditData.length} Audit Logs.`);

    const totalElements = suppliersData.length + vendorsData.length + masterProductsData.length + inventoryItemsData.length + ordersData.length + auditData.length;
    console.log(`\n🎉 SUCCESS: Seeded total ${totalElements} elements into MongoDB collections!`);

    await client.close();
}

if (require.main === module) {
    seed200Elements().catch(err => {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    });
}

module.exports = { seed200Elements };
