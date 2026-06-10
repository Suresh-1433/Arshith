const Group = require('../models/Group');
const User = require('../models/User');
const Message = require('../models/Message');

/**
 * Creates a new community group.
 * The creator is automatically set as the admin.
 */
exports.createGroup = async (req, res) => {
  try {
    const { name } = req.body;

    const newGroup = new Group({
      name,
      admin: req.user.id
    });

    const group = await newGroup.save();
    res.json(group);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Adds a user to an existing community group.
 */
exports.addUserToGroup = async (req, res) => {
  try {
    const { groupId, userId } = req.body;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: 'Group not found' });

    if (group.members.includes(userId)) {
      return res.status(400).json({ message: 'User already in group' });
    }

    group.members.push(userId);
    await group.save();

    res.json(group);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Gets all groups created by the current admin.
 */
exports.getAdminGroups = async (req, res) => {
  try {
    const groups = await Group.find({ admin: req.user.id }).populate('members', 'username');
    res.json(groups);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Fetches all registered users (excluding other admins).
 */
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: 'user' }).select('-password');
    res.json(users);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Fetches all messages across the platform for admin overview.
 */
exports.getAllMessages = async (req, res) => {
  try {
    const messages = await Message.find()
      .sort({ createdAt: 1 })
      .populate('sender', 'username')
      .populate('recipient', 'username name');
    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Broadcasts a message to an entire group.
 * Emits real-time Socket.io events to all online members.
 */
exports.sendBroadcastMessage = async (req, res) => {
  try {
    const { groupId, content, attachment, isCall } = req.body;

    const newMessage = new Message({
      content,
      sender: req.user.id,
      recipient: groupId,
      recipientModel: 'Group',
      type: 'broadcast',
      attachment: attachment || '',
      isCall: isCall || false
    });

    let message = await newMessage.save();
    message = await message.populate('sender', 'username');

    const group = await Group.findById(groupId);
    if (group) {
      group.members.forEach(memberId => {
        req.io.to(memberId.toString()).emit('receive_message', message);
      });
    }
    
    req.io.to('admin_room').emit('receive_message', message);

    res.json(message);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Sends a direct/private message to a specific user.
 */
exports.sendPrivateMessage = async (req, res) => {
  try {
    const { userId, content, attachment, isCall } = req.body;

    const newMessage = new Message({
      content,
      sender: req.user.id,
      recipient: userId,
      recipientModel: 'User',
      type: 'private',
      attachment: attachment || '',
      isCall: isCall || false
    });

    let message = await newMessage.save();
    message = await message.populate('sender', 'username');

    req.io.to(userId.toString()).emit('receive_message', message);
    req.io.to('admin_room').emit('receive_message', message);

    res.json(message);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Deletes a user completely from the database and removes them from all groups.
 */
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    await User.findByIdAndDelete(req.params.id);
    
    const groups = await Group.find({ members: req.params.id });
    for (let group of groups) {
      group.members.pull(req.params.id);
      await group.save();
    }
    
    res.json({ message: 'User removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Sends a broadcast message to multiple selected users at once.
 */
exports.sendBroadcastToSelectedUsers = async (req, res) => {
  try {
    const { userIds, content, attachment, isCall } = req.body;
    
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: 'No users selected' });
    }

    const savedMessages = [];

    for (let userId of userIds) {
      const newMessage = new Message({
        content,
        sender: req.user.id,
        recipient: userId,
        recipientModel: 'User',
        type: 'private',
        attachment: attachment || '',
        isCall: isCall || false
      });

      let message = await newMessage.save();
      message = await message.populate('sender', 'username');
      
      req.io.to(userId.toString()).emit('receive_message', message);
      savedMessages.push(message);
    }
    
    if (savedMessages.length > 0) {
      req.io.to('admin_room').emit('receive_message', savedMessages[0]);
    }

    res.json({ message: `Sent to ${userIds.length} users successfully` });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};
/**
 * Toggles whether a user is 'pinned' at the top of the admin dashboard.
 */
exports.togglePinUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    user.isPinned = !user.isPinned;
    await user.save();
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Deletes a message.
 * Admin can delete a message for everyone, or just for themselves.
 */
exports.deleteMessage = async (req, res) => {
  try {
    const { type } = req.body;
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }
    
    if (type === 'everyone') {
      message.isDeletedForEveryone = true;
    } else {
      if (!message.deletedFor.includes(req.user.id)) {
        message.deletedFor.push(req.user.id);
      }
    }
    
    await message.save();
    
    if (message.recipientModel === 'User') {
      req.io.to(message.recipient.toString()).emit('message_deleted', { messageId: message._id, type, userId: req.user.id });
    } else if (message.recipientModel === 'Group') {
      const group = await Group.findById(message.recipient);
      if (group) {
        group.members.forEach(memberId => {
          req.io.to(memberId.toString()).emit('message_deleted', { messageId: message._id, type, userId: req.user.id });
        });
      }
    }
    req.io.to('admin_room').emit('message_deleted', { messageId: message._id, type, userId: req.user.id });
    
    res.json({ message: 'Message deleted' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};
