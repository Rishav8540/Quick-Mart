const express = require('express');
const router = express.Router();
const { getProducts, getProductById, addReview } = require('../controllers/productController');
const { protect } = require('../middleware/auth');

router.get('/', getProducts);
router.get('/:id', getProductById);
router.post('/:id/review', protect, addReview);

module.exports = router;
