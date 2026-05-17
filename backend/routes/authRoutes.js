const express = require('express');
const router = express.Router();
const { register, login } = require('../controllers/authController');

// Register a new user
router.post('/register', register);

// Login user and get a secure token
router.post('/login', login);

module.exports = router;
