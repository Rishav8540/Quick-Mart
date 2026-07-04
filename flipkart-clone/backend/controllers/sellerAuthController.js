const Seller = require('../models/Seller');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });

// Seller self-registration (pending approval)
exports.registerSeller = async (req, res) => {
  try {
    const { name, email, password, phone, businessName, businessCategory, gstNumber, panNumber } = req.body;
    const exists = await Seller.findOne({ email });
    if (exists) return res.status(400).json({ success: false, message: 'Email already registered' });

    const seller = await Seller.create({
      name, email, password, phone, businessName, businessCategory, gstNumber, panNumber
    });
    res.status(201).json({ success: true, message: 'Registration submitted. Awaiting admin approval.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Seller login
exports.loginSeller = async (req, res) => {
  try {
    const { email, password } = req.body;
    const seller = await Seller.findOne({ email });
    if (!seller || !(await seller.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (seller.status !== 'approved') {
      return res.status(403).json({ success: false, message: `Account status: ${seller.status}. Contact admin.` });
    }
    if (!seller.dashboardAccess) {
      return res.status(403).json({ success: false, message: 'Dashboard access not yet granted by admin.' });
    }

    res.json({
      success: true,
      token: generateToken(seller._id),
      seller: {
        _id: seller._id,
        name: seller.name,
        email: seller.email,
        businessName: seller.businessName,
        status: seller.status,
        dashboardAccess: seller.dashboardAccess,
        logo: seller.logo
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get seller profile
exports.getSellerProfile = async (req, res) => {
  try {
    const seller = await Seller.findById(req.seller._id).select('-password');
    res.json({ success: true, seller });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Update seller profile
exports.updateSellerProfile = async (req, res) => {
  try {
    const updates = req.body;
    delete updates.password;
    delete updates.status;
    delete updates.dashboardAccess;

    const seller = await Seller.findByIdAndUpdate(req.seller._id, updates, { new: true }).select('-password');
    res.json({ success: true, seller });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
