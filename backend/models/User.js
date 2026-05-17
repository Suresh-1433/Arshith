const mongoose = require('mongoose');

// Defines what information is saved for each user in the database
const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    default: 'user'
  }
}, { timestamps: true }); // automatically adds createdAt and updatedAt dates

// Export the model so it can be used to read/write users in controllers
module.exports = mongoose.model('User', userSchema);
