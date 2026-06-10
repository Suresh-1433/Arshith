// 1. Imports and Setup
const express = require('express');
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config({ override: true });
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// 2. Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 3. Real-time WebSockets Setup
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join', (userId) => {
    socket.join(userId);
    console.log(`User ${userId} joined their room`);
  });

  socket.on('join_admin', () => {
    socket.join('admin_room');
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });

  socket.on('mark_messages_read', async ({ userId, contactId, contactType }) => {
    try {
      const Message = require('./models/Message');
      
      let query = { status: { $ne: 'read' } };
      
      if (contactType === 'admin' || contactType === 'user') {
        query.sender = contactId;
        query.recipient = userId;
        query.recipientModel = 'User';
      } else if (contactType === 'group') {
        query.recipient = contactId;
        query.recipientModel = 'Group';
      }

      await Message.updateMany(query, { status: 'read' });
      
      io.to(contactId).emit('messages_status_update', { contactId: userId, status: 'read' });
      if (contactType === 'admin') {
        io.to('admin_room').emit('messages_status_update', { contactId: userId, status: 'read' });
      }
    } catch (err) {
      console.error('Error marking messages read:', err);
    }
  });

  socket.on('mark_messages_delivered', async ({ userId, contactId, contactType }) => {
    try {
      const Message = require('./models/Message');
      
      let query = { status: 'sent' };
      
      if (contactType === 'admin' || contactType === 'user') {
        query.sender = contactId;
        query.recipient = userId;
        query.recipientModel = 'User';
      } else if (contactType === 'group') {
        query.recipient = contactId;
        query.recipientModel = 'Group';
      }

      await Message.updateMany(query, { status: 'delivered' });
      
      io.to(contactId).emit('messages_status_update', { contactId: userId, status: 'delivered' });
      if (contactType === 'admin') {
        io.to('admin_room').emit('messages_status_update', { contactId: userId, status: 'delivered' });
      }
    } catch (err) {
      console.error('Error marking messages delivered:', err);
    }
  });
});

// Allow routes to send real-time messages using req.io
app.use((req, res, next) => {
  req.io = io;
  next();
});

// 4. Connect API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/user', require('./routes/userRoutes'));

// 5. Database Connection & Server Start
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/broadcastPlatform';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB successfully');
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('Database connection error:', err.message);
  });
