const express = require('express');
const router = express.Router();
const { register, login, updateProfile, sendOtp, verifyOtp } = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

// Register a new user
router.post('/register', register);

// Login user and get a secure token
router.post('/login', login);

// OTP based authentication
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);

// Update user profile
router.put('/profile', verifyToken, updateProfile);

module.exports = router;
