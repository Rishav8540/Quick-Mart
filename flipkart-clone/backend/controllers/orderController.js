const Order = require('../models/Order');
const Product = require('../models/Product');

// Place order
exports.placeOrder = async (req, res) => {
  try {
    const { orderItems, shippingAddress, paymentMethod } = req.body;

    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'No order items' });
    }

    // Validate stock & compute prices
    let itemsPrice = 0;
    const enrichedItems = await Promise.all(
      orderItems.map(async (item) => {
        const product = await Product.findById(item.product);
        if (!product || product.status !== 'active') throw new Error(`Product ${item.product} unavailable`);
        if (product.stock < item.quantity) throw new Error(`Insufficient stock for ${product.name}`);

        product.stock -= item.quantity;
        await product.save();
        itemsPrice += product.price * item.quantity;

        return {
          product: product._id,
          seller: product.seller,
          name: product.name,
          image: product.images[0] || '',
          price: product.price,
          quantity: item.quantity
        };
      })
    );

    const taxPrice = Math.round(itemsPrice * 0.18);
    const shippingPrice = itemsPrice > 499 ? 0 : 49;
    const totalPrice = itemsPrice + taxPrice + shippingPrice;

    const order = await Order.create({
      user: req.user._id,
      orderItems: enrichedItems,
      shippingAddress,
      paymentMethod,
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice,
      statusHistory: [{ status: 'placed', note: 'Order placed successfully' }]
    });

    res.status(201).json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get my orders (buyer)
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate('orderItems.product', 'name images')
      .sort('-createdAt');
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get order by ID (buyer)
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('orderItems.product', 'name images brand');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Seller: get orders for their products
exports.getSellerOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const query = { 'orderItems.seller': req.seller._id };
    if (status) query.orderStatus = status;

    const orders = await Order.find(query)
      .populate('user', 'name email phone')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort('-createdAt');
    const total = await Order.countDocuments(query);
    res.json({ success: true, orders, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Seller: dashboard stats
exports.getSellerStats = async (req, res) => {
  try {
    const sellerId = req.seller._id;

    const [totalProducts, activeProducts, totalOrders] = await Promise.all([
      Product.countDocuments({ seller: sellerId }),
      Product.countDocuments({ seller: sellerId, status: 'active' }),
      Order.countDocuments({ 'orderItems.seller': sellerId })
    ]);

    const revenueResult = await Order.aggregate([
      { $match: { 'orderItems.seller': sellerId, isPaid: true } },
      { $unwind: '$orderItems' },
      { $match: { 'orderItems.seller': sellerId } },
      { $group: { _id: null, total: { $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] } } } }
    ]);

    const totalRevenue = revenueResult[0]?.total || 0;
    const recentOrders = await Order.find({ 'orderItems.seller': sellerId }).sort('-createdAt').limit(5);

    res.json({
      success: true,
      stats: { totalProducts, activeProducts, totalOrders, totalRevenue }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Cancel order (buyer)
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (['shipped', 'delivered'].includes(order.orderStatus)) {
      return res.status(400).json({ success: false, message: 'Cannot cancel at this stage' });
    }

    order.orderStatus = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by buyer' });

    // Restore stock
    for (const item of order.orderItems) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
    }

    await order.save();
    res.json({ success: true, message: 'Order cancelled', order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
