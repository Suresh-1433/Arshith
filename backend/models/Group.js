const mongoose = require('mongoose');

// Defines the structure of a Community (Group) in the database
const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User' // List of users that belong to this group
  }],
  admin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // The user who created the group
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Group', groupSchema);
