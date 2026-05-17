const Group = require('../models/Group');
const User = require('../models/User');
const Message = require('../models/Message');

// Admin creates a group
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
    res.status(500).send('Server Error');
  }
};

// Admin adds a user to a group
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
    res.status(500).send('Server Error');
  }
};

// Admin gets all groups they created
exports.getAdminGroups = async (req, res) => {
  try {
    const groups = await Group.find({ admin: req.user.id }).populate('members', 'username');
    res.json(groups);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// Admin gets all users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: 'user' }).select('-password');
    res.json(users);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// Get all messages in the system
exports.getAllMessages = async (req, res) => {
  try {
    const messages = await Message.find()
      .sort({ createdAt: 1 })
      .populate('sender', 'username')
      .populate('recipient', 'username name');
    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// Admin sends a broadcast message
exports.sendBroadcastMessage = async (req, res) => {
  try {
    const { groupId, content } = req.body;

    const newMessage = new Message({
      content,
      sender: req.user.id,
      recipient: groupId,
      recipientModel: 'Group',
      type: 'broadcast'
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
    res.status(500).send('Server Error');
  }
};

// Admin sends a private message
exports.sendPrivateMessage = async (req, res) => {
  try {
    const { userId, content } = req.body;

    const newMessage = new Message({
      content,
      sender: req.user.id,
      recipient: userId,
      recipientModel: 'User',
      type: 'private'
    });

    let message = await newMessage.save();
    message = await message.populate('sender', 'username');

    req.io.to(userId.toString()).emit('receive_message', message);
    req.io.to('admin_room').emit('receive_message', message);

    res.json(message);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// Admin deletes a user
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
    res.status(500).send('Server Error');
  }
};

// Admin sends message to multiple selected users
exports.sendBroadcastToSelectedUsers = async (req, res) => {
  try {
    const { userIds, content } = req.body;
    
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
        type: 'private'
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
    res.status(500).send('Server Error');
  }
};
