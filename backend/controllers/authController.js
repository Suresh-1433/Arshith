const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sendAdminNotification } = require('../utils/mailer');
const twilio = require('twilio');

// Initialize Twilio client if credentials are provided
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const twilioClient = accountSid && authToken ? twilio(accountSid, authToken) : null;

const otpStore = new Map();

/**
 * Registers a new user in the database.
 * Hashes the password before saving and sends a notification to the admin.
 */
exports.register = async (req, res) => {
  try {
    const { username, password, role, mobileNumber } = req.body;

    let user = await User.findOne({ username });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    user = new User({
      username,
      password,
      role: role || 'user',
      ...(mobileNumber && { mobileNumber })
    });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    await user.save();

    // Send email notification to admin asynchronously with plaintext password
    sendAdminNotification(user, password);

    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Username already exists' });
    }
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Authenticates a user with username and password.
 * Returns a JWT token if successful.
 */
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    let user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    const payload = {
      user: {
        id: user.id,
        role: user.role,
        username: user.username
      }
    };
    jwt.sign(
      payload,
      process.env.JWT_SECRET || 'supersecretkey',
      { expiresIn: '1h' },
      (err, token) => {
        if (err) throw err;
        res.json({ 
          token, 
          user: { id: user.id, username: user.username, role: user.role, profilePhoto: user.profilePhoto, email: user.email, bio: user.bio } 
        });
      }
    );
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Updates the user's profile information (bio, photo, mobile, etc.).
 */
exports.updateProfile = async (req, res) => {
  try {
    const { username, email, bio, profilePhoto, mobileNumber } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (username) user.username = username;
    if (email !== undefined) user.email = email;
    if (bio !== undefined) user.bio = bio;
    if (profilePhoto !== undefined) user.profilePhoto = profilePhoto;
    if (mobileNumber !== undefined) user.mobileNumber = mobileNumber;

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email,
        bio: user.bio,
        profilePhoto: user.profilePhoto,
        mobileNumber: user.mobileNumber
      }
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Sends a 6-digit OTP to the provided mobile number.
 * Uses Twilio if configured, otherwise simulates sending in the console.
 */
exports.sendOtp = async (req, res) => {
  try {
    const { mobileNumber } = req.body;
    if (!mobileNumber) {
      return res.status(400).json({ message: 'Mobile number is required' });
    }

    // Check if user exists with this mobile number
    const user = await User.findOne({ mobileNumber });
    if (!user) {
      return res.status(400).json({ message: 'Mobile number not registered. Please login with password and update your profile first.' });
    }

    // Generate a 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Store it with a 5-minute expiration
    otpStore.set(mobileNumber, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
    });

    if (twilioClient && twilioPhoneNumber) {
      try {
        await twilioClient.messages.create({
          body: `Your Broadcast app OTP is: ${otp}`,
          from: twilioPhoneNumber,
          to: mobileNumber
        });
        console.log(`[SMS] OTP sent successfully to ${mobileNumber} via Twilio`);
      } catch (smsError) {
        console.error('Twilio Error:', smsError);
        return res.status(500).json({ message: 'Failed to send SMS OTP. Please check Twilio configuration.' });
      }
    } else {
      // Simulate sending SMS by logging it if Twilio is not configured
      console.log(`\n========================================`);
      console.log(`[SIMULATED SMS] To: ${mobileNumber} - Your OTP is: ${otp}`);
      console.log(`========================================\n`);
    }

    res.json({ message: 'OTP sent successfully', otp: (!twilioClient || !twilioPhoneNumber) ? otp : undefined });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error while sending OTP' });
  }
};

/**
 * Verifies the submitted OTP against the stored OTP.
 * Generates and returns a JWT token if successful.
 */
exports.verifyOtp = async (req, res) => {
  try {
    const { mobileNumber, otp } = req.body;
    
    if (!mobileNumber || !otp) {
      return res.status(400).json({ message: 'Mobile number and OTP are required' });
    }

    const storedData = otpStore.get(mobileNumber);
    
    if (!storedData) {
      return res.status(400).json({ message: 'No OTP requested for this number' });
    }

    if (Date.now() > storedData.expiresAt) {
      otpStore.delete(mobileNumber);
      return res.status(400).json({ message: 'OTP has expired' });
    }

    if (storedData.otp !== otp) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    // OTP is valid. Clear it from store.
    otpStore.delete(mobileNumber);

    // Find user
    let user = await User.findOne({ mobileNumber });
    
    if (!user) {
      return res.status(400).json({ message: 'User not found with this mobile number' });
    }

    // Generate JWT
    const payload = {
      user: {
        id: user.id,
        role: user.role,
        username: user.username
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET || 'supersecretkey',
      { expiresIn: '1h' },
      (err, token) => {
        if (err) throw err;
        res.json({ 
          token, 
          user: { 
            id: user.id, 
            username: user.username, 
            role: user.role, 
            profilePhoto: user.profilePhoto, 
            email: user.email, 
            bio: user.bio,
            mobileNumber: user.mobileNumber
          } 
        });
      }
    );
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server error while verifying OTP' });
  }
};
