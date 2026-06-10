const express = require('express');
const router = express.Router();
const { 
  createGroup, 
  addUserToGroup, 
  getAdminGroups, 
  getAllUsers, 
  sendBroadcastMessage, 
  sendPrivateMessage,
  getAllMessages,
  deleteUser,
  sendBroadcastToSelectedUsers,
  togglePinUser,
  deleteMessage
} = require('../controllers/adminController');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

// Apply security checks so only Admins can use these routes
router.use(verifyToken, verifyAdmin);

// Create a new community group
router.post('/groups', createGroup);

// Get a list of all groups created by this admin
router.get('/groups', getAdminGroups);

// Get a list of all regular users
router.get('/users', getAllUsers);

// Delete a specific user from the system entirely
router.delete('/users/:id', deleteUser);

// Get all messages sent/received by this admin
router.get('/messages', getAllMessages);

// Add a specific user to a specific group
router.post('/groups/add-user', addUserToGroup);

// Send a single message to an entire group
router.post('/messages/broadcast', sendBroadcastMessage);

// Send a single message to multiple individual users at once
router.post('/messages/broadcast-users', sendBroadcastToSelectedUsers);

// Send a private message to one user
router.post('/messages/private', sendPrivateMessage);

// Toggle pin status of a user
router.put('/users/:id/pin', togglePinUser);

// Delete a message
router.delete('/messages/:id', deleteMessage);

module.exports = router;
