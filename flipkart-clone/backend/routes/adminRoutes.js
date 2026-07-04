const express = require('express');
const router = express.Router();
const {
  getDashboardStats, getAllUsers, getUserById, toggleUserStatus,
  getAllSellers, getSellerById, approveSeller, rejectSeller,
  grantDashboardAccess, revokeDashboardAccess, suspendSeller, updateSellerCommission,
  getAllProducts, approveProduct, rejectProduct, toggleFeaturedProduct,
  getAllOrders, updateOrderStatus
} = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);

// Dashboard
router.get('/dashboard', getDashboardStats);

// Users
router.get('/users', getAllUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id/toggle-status', toggleUserStatus);

// Sellers
router.get('/sellers', getAllSellers);
router.get('/sellers/:id', getSellerById);
router.put('/sellers/:id/approve', approveSeller);
router.put('/sellers/:id/reject', rejectSeller);
router.put('/sellers/:id/suspend', suspendSeller);
router.put('/sellers/:id/grant-access', grantDashboardAccess);
router.put('/sellers/:id/revoke-access', revokeDashboardAccess);
router.put('/sellers/:id/commission', updateSellerCommission);

// Products
router.get('/products', getAllProducts);
router.put('/products/:id/approve', approveProduct);
router.put('/products/:id/reject', rejectProduct);
router.put('/products/:id/featured', toggleFeaturedProduct);

// Orders
router.get('/orders', getAllOrders);
router.put('/orders/:id/status', updateOrderStatus);

module.exports = router;
