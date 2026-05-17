import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI, logout } from '../utils/api';
import { io } from 'socket.io-client';

const UserDashboard = () => {
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  
  // Keeps track of which screen the user is currently viewing ('list' or 'chat')
  const [viewState, setViewState] = useState('list');
  const [activeChat, setActiveChat] = useState({ id: 'admin', type: 'admin', name: 'Admin Private Chat' });
  const [notifications, setNotifications] = useState([]);

  const addNotification = (msg) => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, text: msg }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  };

  const navigate = useNavigate();
  const socketRef = useRef();
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    if (!storedUser || storedUser.role !== 'user') {
      navigate('/');
      return;
    }
    setUser(storedUser);
    loadData();

    socketRef.current = io('http://localhost:5000');
    socketRef.current.emit('join', storedUser.id);
    socketRef.current.on('receive_message', (msg) => {
      setMessages(prev => [...prev, msg]);
      
      const isFromMe = msg.sender?._id === storedUser.id;
      if (!isFromMe) {
        addNotification(`New message from ${msg.sender?.username || 'someone'}`);
      }
    });

    return () => socketRef.current.disconnect();
  }, [navigate]);

  useEffect(() => {
    if (viewState === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, viewState, activeChat]);

  const loadData = async () => {
    try {
      const msgsData = await fetchAPI('/user/messages');
      const groupsData = await fetchAPI('/user/groups');
      setMessages(msgsData);
      setGroups(groupsData);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageInput.trim()) return;

    try {
      if (activeChat.type === 'group') {
        await fetchAPI('/user/messages/group', 'POST', { groupId: activeChat.id, content: messageInput });
      } else {
        await fetchAPI('/user/messages', 'POST', { content: messageInput });
      }
      setMessageInput('');
    } catch (err) {
      alert(err.message);
    }
  };

  if (!user) return null;

  // Removed recent message logic for simplicity in list view

  return (
    <div className="mobile-view-container">
      <div className="mobile-app">
        
        {viewState === 'list' && (
          <>
            <div className="mobile-header">
              <h2>💬 Broadcast</h2>
              <button onClick={logout} style={{background:'transparent', border:'none', color:'white', cursor:'pointer'}}>Logout</button>
            </div>
            
            <div className="mobile-content">
              <div className="mobile-list-header">
                <h1>Chats</h1>
                <p>You have {groups.length + 1} active conversations</p>
              </div>

              {/* Admin Chat Item */}
              <div className="mobile-message-item" onClick={() => { setActiveChat({ id: 'admin', type: 'admin', name: 'Admin Private Chat' }); setViewState('chat'); }}>
                <div className="msg-avatar">👑</div>
                <div className="msg-preview">
                  <div className="msg-preview-header">
                    <h4>Admin Private Chat</h4>
                  </div>
                  <div className="msg-snippet">
                    Direct messages with Admin
                  </div>
                </div>
                <div style={{color: '#4328E8', fontSize: '24px', display: 'flex', alignItems: 'center'}}>•</div>
              </div>

              {/* Group Chat Items */}
              {groups.map(g => (
                <div key={g._id} className="mobile-message-item" onClick={() => { setActiveChat({ id: g._id, type: 'group', name: g.name }); setViewState('chat'); }}>
                  <div className="msg-avatar" style={{background: '#e0e7ff', color: '#4328E8', fontSize: '16px', display:'flex', justifyContent:'center', alignItems:'center'}}>👥</div>
                  <div className="msg-preview">
                    <div className="msg-preview-header">
                      <h4>{g.name}</h4>
                    </div>
                    <div className="msg-snippet">
                      Community broadcast and group chat
                    </div>
                  </div>
                  <div style={{color: '#4328E8', fontSize: '24px', display: 'flex', alignItems: 'center'}}>•</div>
                </div>
              ))}
            </div>
          </>
        )}

        {viewState === 'chat' && (
          <>
            <div className="mobile-detail-header">
              <button className="back-btn" onClick={() => setViewState('list')}>←</button>
              <div className="detail-title">{activeChat.name}</div>
              <div style={{width: '20px'}}></div>
            </div>

            <div className="mobile-chat-feed">
              <div style={{textAlign: 'center', marginBottom: '20px', color: '#64748B', fontSize: '13px'}}>
                Today, {new Date().toLocaleDateString()}
              </div>

              {messages.filter(m => {
                if (activeChat.type === 'admin') {
                  return m.type === 'private';
                } else {
                  const recipientId = m.recipient?._id || m.recipient;
                  return m.recipientModel === 'Group' && recipientId === activeChat.id;
                }
              }).map(msg => {
                const isSentByMe = msg.sender._id === user.id;

                return (
                  <div key={msg._id} className="message-card" style={{
                    marginLeft: isSentByMe ? '40px' : '0',
                    marginRight: isSentByMe ? '0' : '40px',
                    background: isSentByMe ? '#4328E8' : 'white',
                    color: isSentByMe ? 'white' : '#1E293B'
                  }}>
                    <div className="message-card-header">
                      <div className="msg-avatar" style={{background: isSentByMe ? 'white' : '#e0e7ff', color: isSentByMe ? '#4328E8' : '#4328E8', display:'flex', justifyContent:'center', alignItems:'center'}}>
                        {isSentByMe ? '👤' : (msg.sender?.role === 'admin' ? '👑' : '👤')}
                      </div>
                      <div>
                        <div className="message-card-title" style={{color: isSentByMe ? 'white' : '#1E293B'}}>
                          {isSentByMe ? 'You' : msg.sender?.username}
                        </div>
                        <div className="message-card-time" style={{color: isSentByMe ? '#e0e7ff' : '#64748B'}}>
                          {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </div>
                      </div>
                    </div>
                    <div className="message-card-body">
                      <p style={{color: 'inherit', margin: 0}}>{msg.content}</p>
                    </div>
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="reply-area">
              <form onSubmit={handleSendMessage}>
                <input 
                  type="text" 
                  placeholder={activeChat.type === 'group' ? "Message community..." : "Reply to admin..."}
                  value={messageInput}
                  onChange={e => setMessageInput(e.target.value)}
                />
                <button type="submit">➤</button>
              </form>
            </div>
          </>
        )}
      </div>
      

      {/* Toast Notifications */}
      <div style={{position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', gap: '10px', zIndex: 9999, width: '90%', maxWidth: '400px'}}>
        {notifications.map(n => (
          <div key={n.id} style={{background: '#4328E8', color: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', textAlign: 'center'}}>
            {n.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserDashboard;
