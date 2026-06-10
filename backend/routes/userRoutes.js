const express = require('express');
const router = express.Router();
const { getMyMessages, sendMessageToAdmin, getUserGroups, sendMessageToGroup, deleteMessage } = require('../controllers/userController');
const { verifyToken } = require('../middleware/auth');

// Ensure user is logged in before they can use these routes
router.use(verifyToken);

// Get all messages related to this user
router.get('/messages', getMyMessages);

// Send a direct message to the Admin
router.post('/messages', sendMessageToAdmin);

// Get all groups the user belongs to
router.get('/groups', getUserGroups);

// Send a message to a group
router.post('/messages/group', sendMessageToGroup);

// Delete a message
router.delete('/messages/:id', deleteMessage);

module.exports = router;
