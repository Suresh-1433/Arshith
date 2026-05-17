const mongoose = require('mongoose');

// Defines the structure of a chat message in the database
const messageSchema = new mongoose.Schema({
  content: {
    type: String,
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Links this ID to the User collection
    required: true
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'recipientModel' // Allows recipient to be either a Group or a single User
  },
  recipientModel: {
    type: String,
    required: true,
    enum: ['Group', 'User'] // Specifies the type of recipient
  },
  type: {
    type: String,
    enum: ['broadcast', 'private'],
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Message', messageSchema);
