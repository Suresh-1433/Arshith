const Message = require('../models/Message');
const Group = require('../models/Group');
const User = require('../models/User');

// ==========================================
// GET ALL MESSAGES OF LOGGED-IN USER
// ==========================================
exports.getMyMessages = async (req, res) => {
  try {
    // Logged in user id
    const userId = req.user.id;

    // Find groups where user is a member
    const groups = await Group.find({ members: userId });

    // Get only group ids
    const groupIds = groups.map(group => group._id);

    // Find messages:
    // 1. Private messages sent to user
    // 2. Group messages from user's groups
    // 3. Messages sent by user
    const messages = await Message.find({
      $or: [
        {
          recipient: userId,
          recipientModel: 'User'
        },
        {
          recipient: { $in: groupIds },
          recipientModel: 'Group'
        },
        {
          sender: userId
        }
      ]
    })
      .sort({ createdAt: 1 }) // oldest to latest
      .populate('sender', 'username');

    // Send messages response
    res.json(messages);

  } catch (err) {
    console.log(err.message);
    res.status(500).send('Server Error');
  }
};

// ==========================================
// SEND MESSAGE TO ADMIN
// ==========================================
exports.sendMessageToAdmin = async (req, res) => {
  try {
    // Get message content from frontend
    const { content } = req.body;

    // Find admin user
    const admin = await User.findOne({ role: 'admin' });

    // If admin not found
    if (!admin) {
      return res.status(404).json({
        message: 'No admin found'
      });
    }

    // Create new message
    const newMessage = new Message({
      content: content,
      sender: req.user.id,
      recipient: admin._id,
      recipientModel: 'User',
      type: 'private'
    });

    // Save message in database
    let message = await newMessage.save();

    // Add sender username
    message = await message.populate('sender', 'username');

    // Send realtime message using socket.io
    req.io.to('admin_room').emit('receive_message', message);

    // Send back to sender also
    req.io.to(req.user.id).emit('receive_message', message);

    // Response
    res.json(message);

  } catch (err) {
    console.log(err.message);
    res.status(500).send('Server Error');
  }
};

// ==========================================
// GET USER GROUPS
// ==========================================
exports.getUserGroups = async (req, res) => {
  try {

    // Find groups where logged-in user exists
    const groups = await Group.find({
      members: req.user.id
    }).populate('members', 'username');

    // Send groups
    res.json(groups);

  } catch (err) {
    console.log(err.message);
    res.status(500).send('Server Error');
  }
};

// ==========================================
// SEND MESSAGE TO GROUP
// ==========================================
exports.sendMessageToGroup = async (req, res) => {
  try {

    // Get group id and message
    const { groupId, content } = req.body;

    // Find group
    const group = await Group.findById(groupId);

    // Check group exists or not
    if (!group) {
      return res.status(404).json({
        message: 'Group not found'
      });
    }

    // Check user is member of group
    if (!group.members.includes(req.user.id)) {
      return res.status(403).json({
        message: 'You are not a member of this group'
      });
    }

    // Create new group message
    const newMessage = new Message({
      content: content,
      sender: req.user.id,
      recipient: groupId,
      recipientModel: 'Group',
      type: 'broadcast'
    });

    // Save message
    let message = await newMessage.save();

    // Populate sender username
    message = await message.populate('sender', 'username');

    // Send realtime message to all group members
    group.members.forEach(memberId => {
      req.io
        .to(memberId.toString())
        .emit('receive_message', message);
    });

    // Also send to admin room
    req.io.to('admin_room').emit('receive_message', message);

    // Response
    res.json(message);

  } catch (err) {
    console.log(err.message);
    res.status(500).send('Server Error');
  }
}