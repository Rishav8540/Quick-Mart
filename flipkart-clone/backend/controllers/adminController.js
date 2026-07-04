const User = require('../models/User');
const Seller = require('../models/Seller');
const Product = require('../models/Product');
const Order = require('../models/Order');
const jwt = require('jsonwebtoken');

// Dashboard stats
exports.getDashboardStats = async (req, res) => {
  try {
    const [totalUsers, totalSellers, totalProducts, totalOrders, recentOrders, pendingSellers, pendingProducts] =
      await Promise.all([
        User.countDocuments({ role: 'buyer' }),
        Seller.countDocuments(),
        Product.countDocuments(),
        Order.countDocuments(),
        Order.find().sort('-createdAt').limit(5).populate('user', 'name email'),
        Seller.countDocuments({ status: 'pending' }),
        Product.countDocuments({ status: 'pending_review' })
      ]);

    const revenueResult = await Order.aggregate([
      { $match: { isPaid: true } },
      { $group: { _id: null, total: { $sum: '$totalPrice' } } }
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;

    const monthlyOrders = await Order.aggregate([
      {
        $group: {
          _id: { month: { $month: '$createdAt' }, year: { $year: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$totalPrice' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ]);

    res.json({
      success: true,
      stats: { totalUsers, totalSellers, totalProducts, totalOrders, totalRevenue, pendingSellers, pendingProducts },
      recentOrders,
      monthlyOrders
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ---- USER MANAGEMENT ----
exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', status } = req.query;
    const query = { role: 'buyer' };
    if (search) query.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    if (status !== undefined) query.isActive = status === 'active';

    const users = await User.find(query)
      .select('-password')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort('-createdAt');
    const total = await User.countDocuments(query);

    res.json({ success: true, users, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const orders = await Order.find({ user: user._id }).sort('-createdAt').limit(10);
    res.json({ success: true, user, orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'suspended'}`, isActive: user.isActive });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ---- SELLER MANAGEMENT ----
exports.getAllSellers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', status } = req.query;
    const query = {};
    if (search) query.$or = [{ name: { $regex: search, $options: 'i' } }, { businessName: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    if (status) query.status = status;

    const sellers = await Seller.find(query)
      .select('-password')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort('-createdAt');
    const total = await Seller.countDocuments(query);

    res.json({ success: true, sellers, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getSellerById = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id).select('-password');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    const products = await Product.find({ seller: seller._id }).limit(10);
    const orders = await Order.find({ 'orderItems.seller': seller._id }).limit(10);
    res.json({ success: true, seller, products, orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.approveSeller = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.status = 'approved';
    seller.approvedBy = req.user._id;
    seller.approvedAt = Date.now();
    await seller.save();
    res.json({ success: true, message: 'Seller approved', seller });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.rejectSeller = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.status = 'rejected';
    await seller.save();
    res.json({ success: true, message: 'Seller rejected' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.grantDashboardAccess = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    if (seller.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Seller must be approved first' });
    }
    seller.dashboardAccess = true;
    // Generate a one-time access link token for admin to share
    const accessToken = jwt.sign({ sellerId: seller._id, type: 'dashboard_invite' }, process.env.JWT_SECRET, { expiresIn: '7d' });
    seller.accessToken = accessToken;
    await seller.save();

    res.json({
      success: true,
      message: 'Dashboard access granted',
      accessToken,
      shareLink: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/seller/setup?token=${accessToken}`
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.revokeDashboardAccess = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.dashboardAccess = false;
    seller.accessToken = null;
    await seller.save();
    res.json({ success: true, message: 'Dashboard access revoked' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.suspendSeller = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.status = 'suspended';
    seller.dashboardAccess = false;
    await seller.save();
    res.json({ success: true, message: 'Seller suspended' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateSellerCommission = async (req, res) => {
  try {
    const { commissionRate } = req.body;
    const seller = await Seller.findByIdAndUpdate(req.params.id, { commissionRate }, { new: true }).select('-password');
    res.json({ success: true, seller });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ---- PRODUCT MANAGEMENT (Admin) ----
exports.getAllProducts = async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', status, category } = req.query;
    const query = {};
    if (search) query.name = { $regex: search, $options: 'i' };
    if (status) query.status = status;
    if (category) query.category = category;

    const products = await Product.find(query)
      .populate('seller', 'name businessName')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort('-createdAt');
    const total = await Product.countDocuments(query);

    res.json({ success: true, products, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.approveProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { status: 'active' }, { new: true });
    res.json({ success: true, message: 'Product approved', product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.rejectProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
    res.json({ success: true, message: 'Product rejected', product });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.toggleFeaturedProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    product.isFeatured = !product.isFeatured;
    await product.save();
    res.json({ success: true, isFeatured: product.isFeatured });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ---- ORDER MANAGEMENT ----
exports.getAllOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const query = {};
    if (status) query.orderStatus = status;

    const orders = await Order.find(query)
      .populate('user', 'name email')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort('-createdAt');
    const total = await Order.countDocuments(query);

    res.json({ success: true, orders, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    order.orderStatus = status;
    order.statusHistory.push({ status, note, date: Date.now() });
    if (status === 'delivered') { order.deliveredAt = Date.now(); }
    await order.save();

    res.json({ success: true, message: 'Order status updated', order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
