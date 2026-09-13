# 🛒 StreetEats — B2B Raw Material Supply Platform

> **StreetEats** is a full-stack, enterprise-grade B2B raw material procurement platform tailored for street food vendors and bulk suppliers. It streamlines order management, real-time inventory tracking, location-based shipping calculation via **Google Maps Routes API**, grievance resolution, and multi-role dashboards (Vendor, Supplier, Admin).

---

## 🌟 Key Features

### 🛒 Vendor Dashboard
- **Product Catalog Browsing**: Filter raw materials by category, search by item name or supplier.
- **Google Maps Shipping Calculation**: Real-time road distance measurement via Google Maps Routes API v2.
  - 🚚 **Free Shipping Radius**: **10 km** free delivery ($₹0$).
  - 🛣️ **Beyond 10 km**: Low nominal rate ($₹15\text{ base} + ₹3/\text{km}$).
- **Instant Checkout & UPI Gateway**: Integrated payment flow supporting UPI apps (Google Pay, PhonePe, Paytm, BHIM) and Cash on Delivery (COD).
- **Order Tracking**: Track pending, accepted, dispatched, and completed raw material orders.

### 🏭 Supplier Dashboard
- **Shop Status Toggle**: Instant toggle to set shop status (`🟢 Accepting Orders` / `🔴 Closed`).
- **Inventory Management**: Add, update stock levels, prices, unit metrics, and raw material categories.
- **Order Processing**: Live order alerts, accept/reject workflows, and delivery status updates.

### 🛡️ Admin Dashboard
- **User & Shop Oversight**: View, verify, suspend, or reactivate vendors and suppliers.
- **Clean Location Badging**: Filter and view vendors & suppliers by clean `City, State` badges.
- **Grievance Redressal Center**: Track vendor support tickets, inspect attached proof images, update ticket status (`Pending`, `In Progress`, `Resolved`).

### ⚡ Infrastructure & Real-Time Sync
- **Nginx Reverse Proxy**: Single entry point on port `80` routing traffic to client and API backends seamlessly.
- **Dockerized Architecture**: Fully containerized environment with MongoDB, Redis, RabbitMQ, Express Server, and Nginx Client.
- **WebSocket Real-Time Notifications**: Live updates for order state transitions using Socket.io.

---

## 🏗️ Technology Stack

| Domain | Technology / Framework |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide React Icons, Socket.io Client |
| **Backend** | Node.js, Express.js, MongoDB (Mongoose / Native Driver), Redis, RabbitMQ |
| **External APIs** | Google Maps Routes API v2 (`https://routes.googleapis.com/directions/v2:computeRoutes`) |
| **Authentication & RBAC** | JWT (JSON Web Tokens), Bcrypt.js, Role-Based Middleware |
| **Containerization & Web Server** | Docker, Docker Compose, Nginx Reverse Proxy |

---

## 📁 Project Structure

```
StreetEats-main/
├── client/                     # Vite React Frontend
│   ├── src/
│   │   ├── components/         # Reusable UI Components (Navbar, Footer, Modals)
│   │   ├── pages/              # VendorDashboard, SupplierDashboard, AdminDashboard, Login
│   │   ├── context/            # Global Auth Context & State
│   │   └── services/           # API helper functions & Socket.io client
│   ├── nginx.conf              # Nginx reverse proxy configuration
│   └── Dockerfile              # Client container dockerfile
├── server/                     # Node.js Express Backend
│   ├── src/
│   │   ├── config/             # DB & Redis connection scripts
│   │   ├── middleware/         # Auth & RBAC verification middleware
│   │   ├── routes/             # API routes (Auth, Vendor, Supplier, Admin, Shipping)
│   │   ├── services/           # Shipping calculation service (Google Maps API)
│   │   └── scripts/            # Utility scripts (open_all_shops, db updates)
│   ├── uploads/                # User uploaded assets & grievance images
│   ├── Dockerfile              # Server container dockerfile
│   └── .env.example            # Sample environment configuration
├── docker-compose.yml          # Multi-container service orchestration
└── README.md                   # Project documentation
```

---

## 🔑 Environment Configuration (`server/.env`)

Create a `.env` file inside the `server/` directory with the following configuration:

```env
PORT=5000
MONGO_URL=mongodb://mongodb:27017/streeteats
JWT_SECRET=your_jwt_secret_key
GOOGLE_MAPS_API_KEY=AIzaSyBMN9n42OCIPnddKUrcl-7nJKdx9Bx_fPg
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [MongoDB](https://www.mongodb.com/) (Local or Atlas)
- [Docker Desktop](https://www.docker.com/) *(Optional for containerized setup)*

---

### Option A: Running with Docker (Recommended)

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Abdul-kareem006/streeteats-platform.git
   cd streeteats-platform
   ```

2. **Configure Environment Variables**:
   Create `server/.env` with the environment block shown above.

3. **Start Containers**:
   ```bash
   docker compose up -d --build
   ```

4. **Access Application**:
   Open browser at **`http://localhost`**

---

### Option B: AWS EC2 Cloud Production Deployment

1. **Launch Instance**: AWS Console ➔ Ubuntu Server 22.04 LTS (`t2.micro` / `t3.micro`, Free Tier).
2. **Security Group**: Allow Inbound Ports `80 (HTTP)`, `443 (HTTPS)`, and `22 (SSH)`.
3. **Connect via EC2 Instance Connect / SSH** and run:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
   git clone https://github.com/Abdul-kareem006/streeteats-platform.git
   cd streeteats-platform
   docker compose up -d --build
   docker compose exec server node src/scripts/seed_200_elements.js
   docker compose exec server node src/scripts/open_all_shops.js
   ```
4. **Access Live Instance**: `http://YOUR_EC2_PUBLIC_IP` (e.g. `http://16.16.199.16`).

#### 🛑 Server Turn Off / On Lifecycle:
- **Turn OFF**: AWS Console ➔ Select Instance ➔ **Stop Instance** (Pauses CPU/traffic, **$0 charges**).
- **Turn ON**: AWS Console ➔ Select Instance ➔ **Start Instance**. Connect to terminal & run:
  ```bash
  cd ~/streeteats-platform && git pull origin main && docker compose up -d
  ```

---

### Option B: Running Locally

1. **Install Server Dependencies & Start Server**:
   ```bash
   cd server
   npm install
   node server.js
   ```

2. **Install Client Dependencies & Start Client**:
   ```bash
   cd ../client
   npm install
   npm run dev
   ```

3. **Update Database Locations & Open Shops**:
   ```bash
   cd ../server
   node update_cities_states_db.js
   node src/scripts/open_all_shops.js
   ```

---

## 📡 Key API Routes Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register-vendor` | Register new Vendor |
| `POST` | `/api/auth/register-supplier` | Register new Supplier (default: Open & Verified) |
| `POST` | `/api/auth/login` | Login user & issue JWT |
| `POST` | `/api/shipping-charge/calculate` | Compute driving distance & shipping charge via Google Maps |
| `POST` | `/api/supplier/shop-status` | Toggle Supplier shop open/closed status |
| `GET` | `/api/admin/vendors` | Fetch all vendors with clean City & State info |
| `GET` | `/api/admin/suppliers` | Fetch all suppliers with clean City & State info |

---

## 📜 License

This project is open-source under the MIT License.
