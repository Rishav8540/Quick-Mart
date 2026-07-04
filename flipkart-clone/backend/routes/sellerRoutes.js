const express = require('express');
const router = express.Router();
const { registerSeller, loginSeller, getSellerProfile, updateSellerProfile } = require('../controllers/sellerAuthController');
const { createProduct, updateProduct, deleteProduct, getMyProducts } = require('../controllers/productController');
const { getSellerOrders, getSellerStats } = require('../controllers/orderController');
const { protectSeller } = require('../middleware/auth');

// Auth
router.post('/register', registerSeller);
router.post('/login', loginSeller);
router.get('/profile', protectSeller, getSellerProfile);
router.put('/profile', protectSeller, updateSellerProfile);

// Products
router.get('/products', protectSeller, getMyProducts);
router.post('/products', protectSeller, createProduct);
router.put('/products/:id', protectSeller, updateProduct);
router.delete('/products/:id', protectSeller, deleteProduct);

// Orders & Stats
router.get('/orders', protectSeller, getSellerOrders);
router.get('/stats', protectSeller, getSellerStats);

module.exports = router;
