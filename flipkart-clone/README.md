# 🛒 QuickMart — Full Stack MERN App

A full-featured e-commerce platform built with the **MERN Stack** (MongoDB, Express, React, Node.js), replicating Flipkart's core functionality with three separate dashboards.

---

## 🏗️ Architecture Overview

```
flipkart-clone/
├── backend/          → Node.js + Express REST API
│   ├── models/       → MongoDB schemas (User, Seller, Product, Order)
│   ├── controllers/  → Business logic
│   ├── routes/       → API endpoints
│   ├── middleware/   → JWT auth, role guards
│   └── server.js     → Entry point
└── frontend/         → React SPA
    └── src/
        ├── pages/
        │   ├── auth/     → Login pages
        │   ├── buyer/    → Store, Cart, Checkout, Orders
        │   ├── admin/    → Full admin dashboard
        │   └── seller/   → Seller dashboard
        ├── context/      → Auth + Cart global state
        └── utils/api.js  → All Axios API calls
```

---

## ✅ Features

### 🛍️ Buyer Storefront
- Browse & search products with filters (category, price, sort)
- Product detail page with image gallery, reviews, ratings
- Shopping cart with quantity management
- 3-step checkout (Address → Payment → Review)
- Order tracking with live status stepper
- Order cancellation

### 🔐 Admin Dashboard (`/admin`)
- **Dashboard**: Stats cards + revenue chart + recent orders
- **Users**: View all buyers, activate/suspend accounts
- **Sellers**: Approve/reject/suspend sellers, set commission rates, **grant/revoke seller dashboard access** (generates a shareable link)
- **Products**: Approve/reject product listings, mark as featured
- **Orders**: View all orders, update order status with notes

### 🏪 Seller Dashboard (`/seller`)
- **Visible only to Admin + Sellers** (buyers cannot see it)
- Admin-controlled access — admin grants dashboard access and shares a link with the seller
- Add, edit, delete products (submitted for admin review)
- View own orders and customer details
- Manage business profile and bank details
- Revenue & order stats

---

## 🚀 Setup Instructions

### 1. Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)
- npm

### 2. Clone & Install

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Configure Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env`:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/quickmart
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRE=30d
FRONTEND_URL=http://localhost:3000
```

### 4. Start the App

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm start
```

### 5. Create Admin Account

Visit once after starting backend:
```
http://localhost:5000/api/seed-admin
```

**Admin credentials:**
- Email: `admin@flipkart.com`
- Password: `admin123`

---

## 🔑 Role-Based Access Flow

```
Buyer  → /login          → Buyer store + order tracking
Admin  → /login          → Admin dashboard (full control)
Seller → /seller/login   → Seller dashboard (if admin granted access)
```

### Seller Onboarding Flow:
1. Seller registers at `/seller/login` → status: **pending**
2. Admin logs in → goes to **Sellers** tab → clicks **Approve**
3. Admin clicks **Grant Dashboard Access** → gets a shareable link
4. Admin shares link with seller (copied to clipboard)
5. Seller uses credentials to login at `/seller/login`
6. Seller can now add products, manage orders

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Buyer registration |
| POST | `/api/auth/login` | Buyer/Admin login |
| GET | `/api/auth/profile` | Get profile |

### Seller
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/seller/register` | Seller self-registration |
| POST | `/api/seller/login` | Seller login |
| GET | `/api/seller/products` | Get own products |
| POST | `/api/seller/products` | Create product |
| PUT | `/api/seller/products/:id` | Update product |
| DELETE | `/api/seller/products/:id` | Delete product |
| GET | `/api/seller/orders` | Get own orders |
| GET | `/api/seller/stats` | Dashboard stats |

### Admin (requires admin JWT)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/dashboard` | Stats + recent data |
| GET | `/api/admin/users` | List all buyers |
| PUT | `/api/admin/users/:id/toggle-status` | Activate/suspend user |
| GET | `/api/admin/sellers` | List all sellers |
| PUT | `/api/admin/sellers/:id/approve` | Approve seller |
| PUT | `/api/admin/sellers/:id/grant-access` | Grant dashboard access |
| PUT | `/api/admin/sellers/:id/revoke-access` | Revoke dashboard access |
| PUT | `/api/admin/sellers/:id/commission` | Update commission % |
| GET | `/api/admin/products` | List all products |
| PUT | `/api/admin/products/:id/approve` | Approve product |
| PUT | `/api/admin/products/:id/featured` | Toggle featured |
| GET | `/api/admin/orders` | List all orders |
| PUT | `/api/admin/orders/:id/status` | Update order status |

### Products (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List active products (with filters) |
| GET | `/api/products/:id` | Product detail |
| POST | `/api/products/:id/review` | Add review (buyer auth) |

### Orders (Buyer auth)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/orders` | Place order |
| GET | `/api/orders/my-orders` | My orders |
| GET | `/api/orders/:id` | Order detail |
| PUT | `/api/orders/:id/cancel` | Cancel order |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router v6, Recharts, React Icons |
| State | Context API (Auth + Cart) |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT (role-based: buyer, admin, seller) |
| Styling | Custom CSS (Flipkart design system) |

---

## 📝 Notes

- Products go through **admin approval** before going live
- Seller dashboard is **completely separate** from the buyer store
- Cart data persists in **localStorage**
- Commission rates are per-seller and set by admin
- Shareable dashboard access links expire in **7 days**
