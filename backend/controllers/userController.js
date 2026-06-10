const Message = require('../models/Message');
const Group = require('../models/Group');
const User = require('../models/User');

/**
 * Fetches all messages related to the logged-in user.
 * This includes private messages received, group messages for groups they belong to, and messages they sent.
 */
exports.getMyMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const groups = await Group.find({ members: userId });
    const groupIds = groups.map(group => group._id);

   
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
      .sort({ createdAt: 1 }) 
      .populate('sender', 'username');


    res.json(messages);

  } catch (err) {
    console.error('Error fetching user messages:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Sends a direct message from the user to the admin.
 * Emits the message via Socket.io in real-time.
 */
exports.sendMessageToAdmin = async (req, res) => {
  try {
    const { content, attachment, isCall } = req.body;
    const admin = await User.findOne({ role: 'admin' });

    if (!admin) {
      return res.status(404).json({
        message: 'No admin found'
      });
    }

    const newMessage = new Message({
      content: content,
      sender: req.user.id,
      recipient: admin._id,
      recipientModel: 'User',
      type: 'private',
      attachment: attachment || '',
      isCall: isCall || false
    });

  
    let message = await newMessage.save();

    message = await message.populate('sender', 'username');

    req.io.to('admin_room').emit('receive_message', message);

  
    req.io.to(req.user.id).emit('receive_message', message);

    // Response
    res.json(message);

  } catch (err) {
    console.error('Error sending message to admin:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Gets a list of all groups the logged-in user is a member of.
 */
exports.getUserGroups = async (req, res) => {
  try {
    const groups = await Group.find({
      members: req.user.id
    }).populate('members', 'username');

    res.json(groups);

  } catch (err) {
    console.error('Error fetching user groups:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Sends a message to a specific group.
 * Only allows members of the group to send messages.
 */
exports.sendMessageToGroup = async (req, res) => {
  try {
    const { groupId, content, attachment, isCall } = req.body;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({
        message: 'Group not found'
      });
    }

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
      type: 'broadcast',
      attachment: attachment || '',
      isCall: isCall || false
    });


    let message = await newMessage.save();

  
    message = await message.populate('sender', 'username');


    group.members.forEach(memberId => {
      req.io
        .to(memberId.toString())
        .emit('receive_message', message);
    });

    req.io.to('admin_room').emit('receive_message', message);

    // Response
    res.json(message);

  } catch (err) {
    console.error('Error sending group message:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
};

/**
 * Deletes a message.
 * Users can delete for themselves, or for everyone (if they are the sender).
 */
exports.deleteMessage = async (req, res) => {
  try {
    const { type } = req.body;
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }
    
    if (type === 'everyone') {
      if (message.sender.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Only the sender can delete for everyone' });
      }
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