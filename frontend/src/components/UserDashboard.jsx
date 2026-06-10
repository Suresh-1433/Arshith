import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI, logout } from '../utils/api';
import { io } from 'socket.io-client';

const UserDashboard = () => {
  // --- STATE DECLARATIONS ---
  
  // Core Data
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [groups, setGroups] = useState([]);
  
  // App & Navigation State
  const [viewState, setViewState] = useState('list'); // 'list', 'chat', 'profile'
  const [activeChat, setActiveChat] = useState({ id: 'admin', type: 'admin', name: 'Admin Private Chat' });
  
  // Chat & Messaging State
  const [messageInput, setMessageInput] = useState('');
  const [attachment, setAttachment] = useState('');
  // Notification & UI State
  const [notifications, setNotifications] = useState([]);
  const [deletingMsgId, setDeletingMsgId] = useState(null);

  // Profile Form States
  const [profilePhoto, setProfilePhoto] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  const addNotification = (msg) => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, text: msg }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  };

  // --- REFS ---
  const navigate = useNavigate();
  const socketRef = useRef();
  const messagesEndRef = useRef(null);

  // --- LIFECYCLE EFFECTS (Mounting & Socket Setup) ---
  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    if (!storedUser || storedUser.role !== 'user') {
      navigate('/');
      return;
    }
    setUser(storedUser);
    setProfilePhoto(storedUser.profilePhoto || '');
    setBio(storedUser.bio || '');
    setEmail(storedUser.email || '');
    setMobileNumber(storedUser.mobileNumber || '');
    loadData();

    socketRef.current = io('http://localhost:5000');
    socketRef.current.emit('join', storedUser.id);
    
    socketRef.current.on('receive_message', (msg) => {
      setMessages(prev => [...prev, msg]);
      
      const isFromMe = msg.sender?._id === storedUser.id;
      if (!isFromMe) {
        addNotification(`New message from ${msg.sender?.username || 'someone'}`);
        // Emit delivered since we received it
        socketRef.current.emit('mark_messages_delivered', {
          userId: storedUser.id,
          contactId: msg.sender?._id || msg.sender,
          contactType: msg.recipientModel === 'Group' ? 'group' : 'admin'
        });
      }
    });

    socketRef.current.on('message_deleted', ({ messageId, type, userId }) => {
      setMessages(prev => prev.map(m => {
        if (m._id === messageId) {
          if (type === 'everyone') {
            return { ...m, isDeletedForEveryone: true };
          } else {
            return { ...m, deletedFor: [...(m.deletedFor || []), userId] };
          }
        }
        return m;
      }));
    });

    socketRef.current.on('messages_status_update', ({ contactId, status }) => {
      setMessages(prev => prev.map(m => {
        if (m.recipientModel === 'User' && m.recipient === contactId) {
          return { ...m, status };
        }
        return m;
      }));
    });

    return () => socketRef.current.disconnect();
  }, [navigate]);

  useEffect(() => {
    if (viewState === 'chat' && activeChat) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      
      // Mark messages as read when opening chat
      if (socketRef.current && user) {
        socketRef.current.emit('mark_messages_read', {
          userId: user.id,
          contactId: activeChat.type === 'admin' ? null : activeChat.id, // We'd need admin ID for precise logic, but we'll use activeChat
          contactType: activeChat.type
        });
      }
    }
  }, [messages, viewState, activeChat, user]);

  // --- DATA FETCHING ---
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

  const handleImageUpload = (e, setter) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setter(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // --- PROFILE HANDLERS ---
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await fetchAPI('/auth/profile', 'PUT', { email, bio, profilePhoto, mobileNumber });
      setUser(res.user);
      localStorage.setItem('user', JSON.stringify(res.user));
      addNotification('Profile updated successfully!');
      setViewState('list');
    } catch (err) {
      alert(err.message);
    }
  };

  // --- CHAT & MESSAGING HANDLERS ---
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageInput.trim() && !attachment) return;

    try {
      if (activeChat.type === 'group') {
        await fetchAPI('/user/messages/group', 'POST', { groupId: activeChat.id, content: messageInput || 'Photo', attachment });
      } else {
        await fetchAPI('/user/messages', 'POST', { content: messageInput || 'Photo', attachment });
      }
      setMessageInput('');
      setAttachment('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateZoomCall = async () => {
    try {
      const roomName = `BroadcastRoom_${Math.random().toString(36).substring(2, 10)}`;
      const meetLink = `https://meet.jit.si/${roomName}`;
      const callContent = `Join my Video meeting: ${meetLink}`;
      
      if (activeChat.type === 'group') {
        await fetchAPI('/user/messages/group', 'POST', { 
          groupId: activeChat.id, 
          content: callContent,
          isCall: true
        });
      } else {
        await fetchAPI('/user/messages', 'POST', { 
          content: callContent,
          isCall: true
        });
      }
      addNotification('Video call started!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteMessage = async (msgId, type) => {
    try {
      await fetchAPI(`/user/messages/${msgId}`, 'DELETE', { type });
      setDeletingMsgId(null);
    } catch (err) { alert(err.message); }
  };

  // --- RENDER LOGIC ---
  if (!user) return null;

  return (
    <div className="mobile-view-container">
      <div className="mobile-app">
        
        {viewState === 'list' && (
          <>
            <div className="mobile-header">
              <h2>💬 Broadcast</h2>
              <div style={{display: 'flex', gap: '10px'}}>
                <button onClick={() => setViewState('profile')} style={{background:'transparent', border:'none', color:'white', cursor:'pointer', fontSize: '20px'}}>👤</button>
                <button onClick={logout} style={{background:'transparent', border:'none', color:'white', cursor:'pointer'}}>Logout</button>
              </div>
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

        {viewState === 'profile' && (
          <>
            <div className="mobile-detail-header">
              <button className="back-btn" onClick={() => setViewState('list')}>←</button>
              <div className="detail-title">Edit Profile</div>
              <div style={{width: '20px'}}></div>
            </div>
            <div className="mobile-content" style={{padding: '20px'}}>
              <form onSubmit={handleUpdateProfile} style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px'}}>
                  <div className="avatar-sm" style={{width: '100px', height: '100px', borderRadius: '50%', background: '#e0e7ff', backgroundImage: `url(${profilePhoto})`, backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '40px'}}>
                    {!profilePhoto && '👤'}
                  </div>
                  <label style={{color: '#4328E8', cursor: 'pointer', fontWeight: 'bold'}}>
                    Change Photo
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, setProfilePhoto)} style={{display: 'none'}} />
                  </label>
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" />
                </div>

                <div className="form-group">
                  <label>Mobile Number</label>
                  <input type="text" value={mobileNumber} onChange={e => setMobileNumber(e.target.value)} placeholder="e.g. 9014750031" />
                </div>

                <div className="form-group">
                  <label>Bio</label>
                  <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell us about yourself..." style={{width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ccc', minHeight: '80px'}}></textarea>
                </div>

                <button type="submit" className="btn btn-primary" style={{marginTop: '20px'}}>Save Changes</button>
              </form>
            </div>
          </>
        )}

        {viewState === 'chat' && (
          <>
            <div className="mobile-detail-header">
              <button className="back-btn" onClick={() => setViewState('list')}>←</button>
              <div className="detail-title">{activeChat.name}</div>
              <div style={{width: '30px', display: 'flex', justifyContent: 'flex-end'}}>
                <button onClick={handleCreateZoomCall} style={{background:'transparent', border:'none', color:'white', fontSize:'20px', cursor:'pointer'}} title="Start Video Call">
                  📹
                </button>
              </div>
            </div>

            <div className="mobile-chat-feed">
              <div style={{textAlign: 'center', marginBottom: '20px', color: '#64748B', fontSize: '13px'}}>
                Today, {new Date().toLocaleDateString()}
              </div>

              {messages.filter(m => {
                if (m.isDeletedForEveryone) return false;
                if (m.deletedFor?.includes(user.id)) return false;
                if (!m.sender) return false;
                if (activeChat.type === 'admin') {
                  return m.type === 'private';
                } else {
                  const recipientId = m.recipient?._id || m.recipient;
                  return m.recipientModel === 'Group' && recipientId === activeChat.id;
                }
              }).map(msg => {
                const isSentByMe = msg.sender?._id === user.id;

                return (
                  <div key={msg._id} className="message-card" style={{
                    marginLeft: isSentByMe ? '40px' : '0',
                    marginRight: isSentByMe ? '0' : '40px',
                    background: isSentByMe ? '#4328E8' : 'white',
                    color: isSentByMe ? 'white' : '#1E293B',
                    position: 'relative'
                  }}>
                    <div className="message-card-header" style={{display: 'flex', justifyContent: 'space-between', width: '100%'}}>
                      <div style={{display: 'flex', gap: '10px', alignItems: 'center'}}>
                        <div className="msg-avatar" style={{
                          background: isSentByMe ? 'white' : '#e0e7ff', 
                          color: isSentByMe ? '#4328E8' : '#4328E8', 
                          backgroundImage: `url(${msg.sender?.profilePhoto || ''})`,
                          backgroundSize: 'cover',
                          display:'flex', justifyContent:'center', alignItems:'center'
                        }}>
                          {!msg.sender?.profilePhoto && (isSentByMe ? '👤' : (msg.sender?.role === 'admin' ? '👑' : '👤'))}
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
                      <div style={{position: 'relative', cursor: 'pointer', opacity: 0.8}} onClick={(e) => { e.stopPropagation(); setDeletingMsgId(deletingMsgId === msg._id ? null : msg._id); }}>
                        🗑️
                        {deletingMsgId === msg._id && (
                          <div className="message-popup-menu">
                            <button className="message-popup-btn" onClick={(e) => { e.stopPropagation(); handleDeleteMessage(msg._id, 'me'); }}>Delete for me</button>
                            {isSentByMe && <button className="message-popup-btn danger" onClick={(e) => { e.stopPropagation(); handleDeleteMessage(msg._id, 'everyone'); }}>Delete for everyone</button>}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="message-card-body" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                      {msg.attachment && (
                        <img src={msg.attachment} alt="attachment" style={{width: '100%', borderRadius: '8px', marginTop: '10px'}} />
                      )}
                      
                      {msg.isCall ? (
                        <div style={{background: 'rgba(255,255,255,0.2)', padding: '15px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.3)', textAlign: 'center'}}>
                          <div style={{fontSize: '24px', marginBottom: '10px'}}>📹</div>
                          <p style={{margin: '0 0 10px 0', fontWeight: 'bold'}}>Video Meeting</p>
                          <a href={msg.content.replace('Join my Video meeting: ', '').replace('Join my Zoom meeting: ', '')} target="_blank" rel="noreferrer" style={{display: 'inline-block', background: 'white', color: '#4328E8', padding: '8px 16px', borderRadius: '20px', textDecoration: 'none', fontWeight: 'bold'}}>Join Call</a>
                        </div>
                      ) : (
                        <p style={{color: 'inherit', margin: 0}}>{msg.content}</p>
                      )}
                    </div>
                    
                    {isSentByMe && (
                      <div style={{position: 'absolute', bottom: '8px', right: '12px', fontSize: '12px', color: msg.status === 'read' ? 'red' : '#CBD5E1', fontWeight: 'bold'}}>
                        {msg.status === 'sent' ? '✓' : '✓✓'}
                      </div>
                    )}
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="reply-area" style={{display: 'flex', flexDirection: 'column'}}>
              {attachment && (
                <div style={{position: 'relative', padding: '10px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'inline-block'}}>
                  <img src={attachment} alt="Preview" style={{height: '60px', borderRadius: '4px'}} />
                  <button onClick={() => setAttachment('')} style={{position: 'absolute', top: '5px', right: '5px', background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer'}}>×</button>
                </div>
              )}
              <form onSubmit={handleSendMessage} style={{display: 'flex', alignItems: 'center', width: '100%', gap: '10px'}}>
                <label style={{cursor: 'pointer', fontSize: '20px', color: '#64748B'}}>
                  📎
                  <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, setAttachment)} style={{display: 'none'}} />
                </label>
                <input 
                  type="text" 
                  placeholder={activeChat.type === 'group' ? "Message community..." : "Reply to admin..."}
                  value={messageInput}
                  onChange={e => setMessageInput(e.target.value)}
                  style={{flex: 1}}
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
