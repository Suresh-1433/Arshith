import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI, logout } from '../utils/api';
import { io } from 'socket.io-client';

const AdminDashboard = () => {
  const [user, setUser] = useState(null);
  // Keeps track of the currently active tab
  const [activeTab, setActiveTab] = useState('communities');
  
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  
  const [activeContact, setActiveContact] = useState(null);
  const [messageInput, setMessageInput] = useState('');

  const [groupName, setGroupName] = useState('');
  const [selectedGroupToAdd, setSelectedGroupToAdd] = useState('');
  const [selectedUserToAdd, setSelectedUserToAdd] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef(null);

  const [selectedUsers, setSelectedUsers] = useState([]);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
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
    if (!storedUser || storedUser.role !== 'admin') {
      navigate('/');
      return;
    }
    setUser(storedUser);
    loadData();

    socketRef.current = io('http://localhost:5000');
    socketRef.current.emit('join_admin');
    socketRef.current.on('receive_message', (msg) => {
      setMessages(prev => [...prev, msg]);
      // Show a toast notification if the message is from someone else
      const isFromMe = msg.sender?._id === storedUser.id;
      if (!isFromMe) {
        addNotification(`New message from ${msg.sender?.username || 'someone'}`);
      }
    });

    return () => socketRef.current.disconnect();
  }, [navigate]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeContact]);

  const loadData = async () => {
    try {
      const groupsData = await fetchAPI('/admin/groups');
      const usersData = await fetchAPI('/admin/users');
      const msgsData = await fetchAPI('/admin/messages');
      setGroups(groupsData);
      setUsers(usersData);
      setMessages(msgsData);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeContact) return;
    try {
      if (activeContact.type === 'group') {
        await fetchAPI('/admin/messages/broadcast', 'POST', { groupId: activeContact.id, content: messageInput });
      } else {
        await fetchAPI('/admin/messages/private', 'POST', { userId: activeContact.id, content: messageInput });
      }
      setMessageInput('');
    } catch (err) { alert(err.message); }
  };

  const handleSendMultiBroadcast = async () => {
    if (!broadcastMessage.trim() || selectedUsers.length === 0) return;
    try {
      await fetchAPI('/admin/messages/broadcast-users', 'POST', { userIds: selectedUsers, content: broadcastMessage });
      setBroadcastMessage('');
      setShowBroadcastModal(false);
      setSelectedUsers([]);
      loadData();
      addNotification('Broadcast sent successfully!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    try {
      await fetchAPI('/admin/groups', 'POST', { name: groupName });
      setGroupName('');
      loadData();
    } catch (err) { alert(err.message); }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await fetchAPI('/admin/groups/add-user', 'POST', { groupId: selectedGroupToAdd, userId: selectedUserToAdd });
      loadData();
      setSelectedUserToAdd('');
    } catch (err) { alert(err.message); }
  };

  const handleRemoveUser = async (userId) => {
    if (!window.confirm('Are you sure you want to remove this user?')) return;
    try {
      await fetchAPI(`/admin/users/${userId}`, 'DELETE');
      setUsers(users.filter(u => u._id !== userId));
    } catch (err) { alert(err.message); }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setIsSearching(true);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setIsSearching(false);
    }, 500);
  };

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (u.email && u.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (!user) return null;

  const activeMessages = messages.filter(m => {
    if (!activeContact) return false;
    if (!m.sender) return false; // Skip this message if the sender's account was deleted
    
    // Check if the active contact is a community (group)
    if (activeContact.type === 'group') {
      const recipientId = m.recipient?._id || m.recipient;
      return m.recipientModel === 'Group' && recipientId === activeContact.id;
    } 
    
    // Check if the active contact is a user (private message)
    else {
      const recipientId = m.recipient?._id || m.recipient;
      if (m.sender._id === user.id) return recipientId === activeContact.id;
      return m.sender._id === activeContact.id;
    }
  });

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">💬</div>
          <div className="sidebar-title">Broadcast</div>
        </div>

        <ul className="nav-links">
          <li className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
            📊 Dashboard
          </li>
          <li className={`nav-item ${activeTab === 'communities' ? 'active' : ''}`} onClick={() => setActiveTab('communities')}>
            👥 Communities
          </li>
          <li className={`nav-item ${activeTab === 'members' ? 'active' : ''}`} onClick={() => setActiveTab('members')}>
            👤 Members
          </li>
          <li className={`nav-item ${activeTab === 'messages' || activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('messages')}>
            ✉️ Messages
          </li>
          <li className="nav-item">
            ⚙️ Profile
          </li>
          <li className="nav-item" onClick={logout} style={{marginTop: 'auto', color: '#EF4444'}}>
            🚪 Logout
          </li>
        </ul>

        <div className="sidebar-footer">
          <div className="avatar-sm"></div>
          <div className="user-info-sm">
            <h4>Admin</h4>
            <p>{user.username}</p>
          </div>
        </div>
      </aside>

      <main className="main-content">
        
        {activeTab === 'communities' && (
          <>
            <div className="page-header">
              <div>
                <h1>Communities</h1>
                <p>Manage your communities and send broadcast messages</p>
              </div>
              <form onSubmit={handleCreateGroup} style={{display: 'flex', gap: '10px'}}>
                <input type="text" placeholder="New Community Name" value={groupName} onChange={e => setGroupName(e.target.value)} required />
                <button type="submit" className="btn btn-primary" style={{width: 'auto', whiteSpace: 'nowrap'}}>+ Create Community</button>
              </form>
            </div>
            
            <div className="content-body">
              {groups.map(g => (
                <div key={g._id} className="community-card">
                  <div className="community-info">
                    <div className="community-icon">👥</div>
                    <div className="community-details">
                      <h3>{g.name}</h3>
                      <p>{g.members.length} members</p>
                    </div>
                  </div>
                  <div className="community-actions">
                    <button className="btn btn-outline" onClick={() => { setActiveContact({ id: g._id, name: g.name, type: 'group' }); setActiveTab('chat'); }}>View</button>
                  </div>
                </div>
              ))}
              {groups.length === 0 && <p style={{color: '#64748B'}}>No communities yet. Create one above!</p>}
            </div>
          </>
        )}

        {activeTab === 'members' && (
          <>
            <div className="page-header">
              <div>
                <h1>All Members</h1>
                <p>Manage users and assign them to communities</p>
              </div>
              <form onSubmit={handleAddUser} style={{display: 'flex', gap: '10px'}}>
                <select value={selectedUserToAdd} onChange={e => setSelectedUserToAdd(e.target.value)} required style={{width: '180px'}}>
                  <option value="">Select User</option>
                  {users.map(u => <option key={u._id} value={u._id}>{u.username}</option>)}
                </select>
                <select value={selectedGroupToAdd} onChange={e => setSelectedGroupToAdd(e.target.value)} required style={{width: '180px'}}>
                  <option value="">Select Community</option>
                  {groups.map(g => <option key={g._id} value={g._id}>{g.name}</option>)}
                </select>
                <button type="submit" className="btn btn-primary" style={{width: 'auto', whiteSpace: 'nowrap'}}>+ Add to Community</button>
              </form>
            </div>

            <div className="content-body">
              <style>{`
                @keyframes admin-spin { 100% { transform: rotate(360deg); } }
              `}</style>
              <div className="table-container">
                <div className="table-header">
                  <div className="search-bar" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input type="text" placeholder="Search members..." value={searchQuery} onChange={handleSearchChange} />
                    {isSearching && (
                      <div style={{ width: '18px', height: '18px', border: '2px solid #E2E8F0', borderTop: '2px solid #4328E8', borderRadius: '50%', animation: 'admin-spin 1s linear infinite' }}></div>
                    )}
                  </div>
                  {selectedUsers.length > 0 && (
                    <button className="btn btn-primary" onClick={() => setShowBroadcastModal(true)}>
                      Broadcast to Selected ({selectedUsers.length})
                    </button>
                  )}
                </div>
                <table>
                  <thead>
                    <tr>
                      <th style={{width: '40px'}}>
                        <input 
                          type="checkbox" 
                          checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0} 
                          onChange={(e) => setSelectedUsers(e.target.checked ? filteredUsers.map(u => u._id) : [])} 
                        />
                      </th>
                      <th>Name</th>
                      <th>Email / ID</th>
                      <th>Joined At</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(u => (
                      <tr key={u._id}>
                        <td>
                          <input 
                            type="checkbox" 
                            checked={selectedUsers.includes(u._id)} 
                            onChange={(e) => {
                              if (e.target.checked) setSelectedUsers([...selectedUsers, u._id]);
                              else setSelectedUsers(selectedUsers.filter(id => id !== u._id));
                            }} 
                          />
                        </td>
                        <td>
                          <div className="user-row-info">
                            <div className="avatar-sm" style={{background: '#e0e7ff'}}></div>
                            {u.username}
                          </div>
                        </td>
                        <td>{u.username}@example.com</td>
                        <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                        <td style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
                          <button className="btn btn-outline btn-sm" onClick={() => { setActiveContact({ id: u._id, name: u.username, type: 'user' }); setActiveTab('chat'); }}>Message</button>
                          <button className="btn btn-outline btn-sm" style={{color: '#EF4444', borderColor: '#EF4444'}} onClick={() => handleRemoveUser(u._id)}>Remove</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'messages' && (
          <>
            <div className="page-header">
              <div>
                <h1>Recent Chats</h1>
                <p>Select a recent conversation to resume messaging.</p>
              </div>
            </div>
            <div className="content-body" style={{display: 'flex', gap: '20px', flexWrap: 'wrap'}}>
              {Array.from(new Set(messages.map(m => m.recipientModel === 'Group' ? `group_${m.recipient?._id}` : (m.sender?._id === user.id ? `user_${m.recipient?._id}` : `user_${m.sender?._id}`)))).map(chatKey => {
                const parts = chatKey.split('_');
                const type = parts[0];
                const id = parts[1];
                if (!id || id === 'undefined') return null;
                const name = type === 'group' 
                  ? groups.find(g => g._id === id)?.name 
                  : users.find(u => u._id === id)?.username;
                if (!name) return null;
                
                return (
                  <div key={chatKey} className="community-card" style={{width: '300px', cursor: 'pointer', flex: '1 1 300px'}} onClick={() => { setActiveContact({ id, name, type }); setActiveTab('chat'); }}>
                    <div className="community-info">
                      <div className="community-icon">{type === 'group' ? '👥' : '👤'}</div>
                      <div className="community-details">
                        <h3 style={{margin:0}}>{name}</h3>
                        <p style={{margin:0, fontSize:'12px', color:'#64748B'}}>{type === 'group' ? 'Community Broadcast' : 'Private Message'}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
              {messages.length === 0 && <p style={{color: '#64748B'}}>No recent chats yet.</p>}
            </div>
          </>
        )}

        {activeTab === 'chat' && activeContact && (
          <div style={{display: 'flex', height: '100%', background: '#F4F6F9'}}>
            <div style={{flex: 1, display: 'flex', flexDirection: 'column', borderRight: activeContact.type === 'group' ? '1px solid #E2E8F0' : 'none'}}>
              <div className="chat-header" style={{background: 'white', padding: '20px 40px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '16px'}}>
                <button className="btn btn-outline btn-sm" onClick={() => setActiveTab('communities')}>← Back</button>
                <div>
                  <h3 style={{margin: 0}}>{activeContact.type === 'group' ? '📢' : '👤'} {activeContact.name}</h3>
                  <p style={{margin: 0, fontSize: '13px', color: '#64748B'}}>{activeContact.type === 'group' ? 'Community Broadcast' : 'Private Direct Message'}</p>
                </div>
              </div>
              
              <div className="chat-messages" style={{flex: 1, padding: '40px', overflowY: 'auto'}}>
                {activeMessages.map(msg => {
                  const isSentByMe = msg.sender?._id === user.id;
                  return (
                    <div key={msg._id} className="message-card" style={{maxWidth: '70%', alignSelf: isSentByMe ? 'flex-end' : 'flex-start', marginLeft: isSentByMe ? 'auto' : '0'}}>
                      <div className="message-card-header">
                        <div className="avatar-sm" style={{background: isSentByMe ? '#4328E8' : '#ccc'}}></div>
                        <div>
                          <div className="message-card-title">{msg.sender?.username || 'Unknown User'}</div>
                          <div className="message-card-time">{new Date(msg.createdAt).toLocaleString()}</div>
                        </div>
                      </div>
                      <div className="message-card-body">
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>

              <div style={{padding: '20px 40px', background: 'white', borderTop: '1px solid #E2E8F0'}}>
                <form onSubmit={handleSendMessage} style={{display: 'flex', gap: '16px'}}>
                  <input type="text" placeholder="Type a message..." value={messageInput} onChange={e => setMessageInput(e.target.value)} style={{background: '#F4F6F9'}} />
                  <button type="submit" className="btn btn-primary" style={{width: '120px'}}>Send</button>
                </form>
              </div>
            </div>

            {activeContact.type === 'group' && (
              <div style={{width: '300px', background: 'white', display: 'flex', flexDirection: 'column'}}>
                <div style={{padding: '20px', borderBottom: '1px solid #E2E8F0', fontWeight: 'bold', fontSize: '16px'}}>
                  Community Members ({groups.find(g => g._id === activeContact.id)?.members?.length || 0})
                </div>
                <div style={{padding: '20px', overflowY: 'auto', flex: 1}}>
                  {groups.find(g => g._id === activeContact.id)?.members?.map(m => (
                    <div key={m._id} style={{display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px'}}>
                      <div className="avatar-sm" style={{background: '#e0e7ff', width: '32px', height: '32px', display:'flex', alignItems:'center', justifyContent:'center', color:'#4328E8', fontSize:'14px'}}>
                        {m.username.charAt(0).toUpperCase()}
                      </div>
                      <div style={{fontSize: '15px', fontWeight: '500', color: '#1E293B'}}>{m.username}</div>
                    </div>
                  ))}
                  {groups.find(g => g._id === activeContact.id)?.members?.length === 0 && (
                    <p style={{color: '#64748B', fontSize: '14px', margin: 0}}>No members yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {(activeTab === 'dashboard') && (
          <div className="page-header" style={{flexDirection: 'column', alignItems: 'flex-start'}}>
            <h1 style={{marginBottom: '20px'}}>Dashboard Overview</h1>
            <div style={{display: 'flex', gap: '20px', width: '100%'}}>
              <div className="community-card" style={{flex: 1, padding: '30px'}}>
                <div style={{fontSize: '36px', fontWeight: 'bold', color: '#4328E8'}}>{groups.length}</div>
                <div style={{color: '#64748B', fontWeight: '500'}}>Total Communities</div>
              </div>
              <div className="community-card" style={{flex: 1, padding: '30px'}}>
                <div style={{fontSize: '36px', fontWeight: 'bold', color: '#4328E8'}}>{users.length}</div>
                <div style={{color: '#64748B', fontWeight: '500'}}>Total Members</div>
              </div>
              <div className="community-card" style={{flex: 1, padding: '30px'}}>
                <div style={{fontSize: '36px', fontWeight: 'bold', color: '#4328E8'}}>{messages.length}</div>
                <div style={{color: '#64748B', fontWeight: '500'}}>Total Messages</div>
              </div>
            </div>
          </div>
        )}

        {(activeTab === 'profile') && (
          <div className="page-header" style={{flexDirection: 'column', alignItems: 'flex-start'}}>
            <h1 style={{marginBottom: '20px'}}>Admin Profile</h1>
            <div className="community-card" style={{width: '400px', flexDirection: 'column', alignItems: 'flex-start', padding: '30px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '20px'}}>
                <div className="avatar-sm" style={{width: '60px', height: '60px', fontSize: '24px', background: '#e0e7ff', display:'flex', alignItems:'center', justifyContent:'center'}}>👑</div>
                <div>
                  <h3 style={{margin: 0, fontSize: '20px'}}>{user.username}</h3>
                  <p style={{margin: 0, color: '#64748B', marginTop: '5px'}}>Role: {user.role.toUpperCase()}</p>
                </div>
              </div>
              <button className="btn btn-outline" style={{width: '100%', borderColor: '#EF4444', color: '#EF4444'}} onClick={logout}>Sign Out</button>
            </div>
          </div>
        )}

      </main>

      {/* Broadcast Modal */}
      {showBroadcastModal && (
        <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000}}>
          <div style={{background: 'white', padding: '30px', borderRadius: '12px', width: '400px'}}>
            <h2 style={{marginTop: 0}}>Broadcast to {selectedUsers.length} Users</h2>
            <textarea 
              value={broadcastMessage}
              onChange={e => setBroadcastMessage(e.target.value)}
              placeholder="Type your message..."
              style={{width: '100%', height: '100px', padding: '10px', marginTop: '10px', borderRadius: '8px', border: '1px solid #ccc', resize: 'vertical'}}
            />
            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px'}}>
              <button className="btn btn-outline" onClick={() => setShowBroadcastModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSendMultiBroadcast}>Send Broadcast</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div style={{position: 'fixed', bottom: '20px', right: '20px', display: 'flex', flexDirection: 'column', gap: '10px', zIndex: 9999}}>
        {notifications.map(n => (
          <div key={n.id} style={{background: '#1E293B', color: 'white', padding: '15px 25px', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)'}}>
            {n.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminDashboard;
