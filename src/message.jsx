import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import SimplePeer from 'simple-peer';
import pinter from './pinter.jpg'
import socket from './socket';

function Message() {
    const [users, setUsers] = useState([]);
    const [allUsers, setAllUsers] = useState([]); // full list for client-side search
    const [searchQuery, setSearchQuery] = useState('');
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [typing, setTyping] = useState(false);
    const [loading, setLoading] = useState(true);
    const inputRef = useRef(null);
    const [inCall, setInCall] = useState(false);
    const [incomingCall, setIncomingCall] = useState(null); // Changed to hold call data
    const [callType, setCallType] = useState(null); // 'video' or 'audio'
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const peerRef = useRef(null);
    const localStreamRef = useRef(null);
    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const remoteAudioRef = useRef(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const attachInputRef = useRef(null);

    // Get current user from localStorage (set during login)
    useEffect(() => {
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setCurrentUserId(user.id);
                setCurrentUser(user);
                // Emit user join event
                if (socket && socket.emit) socket.emit('user-join', user.id);
            } catch (error) {
                console.error('Error parsing user:', error);
            }
        }
        setLoading(false);
    }, []);

    // Fetch all users and prepare for client-side searching; also fetch a last-message preview per user
    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await axios.get('/api/users');
                // Filter out current user if we have one
                const filteredUsers = response.data.filter(user => currentUserId ? user.id !== currentUserId : true);

                // attach placeholders
                const withPlaceholders = filteredUsers.map(u => ({ ...u, lastMessage: '', lastAt: null }));
                setAllUsers(withPlaceholders);
                setUsers(withPlaceholders);

                // Try to fetch last message per user (best-effort, limited to avoid too many requests)
                if (currentUserId) {
                    const limit = 20; // only fetch last message for up to 20 users to be safe
                    const batch = withPlaceholders.slice(0, limit);
                    const promises = batch.map(async (u) => {
                        try {
                            const resp = await axios.get(`/api/users/${currentUserId}/messages/${u.id}`);
                            const msgs = resp.data || [];
                            if (msgs.length) {
                                const last = msgs[msgs.length - 1];
                                return { id: u.id, lastMessage: last.text || '', lastAt: last.createdAt || null };
                            }
                        } catch {
                            // ignore per-user failures
                        }
                        return { id: u.id, lastMessage: '', lastAt: null };
                    });

                    const results = await Promise.all(promises);
                    const map = {};
                    results.forEach(r => { map[r.id] = r; });

                    setUsers(prev => prev.map(u => ({ ...u, lastMessage: map[u.id]?.lastMessage || u.lastMessage, lastAt: map[u.id]?.lastAt || u.lastAt })));
                }
            } catch (error) {
                console.error('Failed to fetch users:', error);
            }
        };

        // Always try to fetch users so view can populate; sending requires login
        fetchUsers();
    }, [currentUserId]);

    // Debounced client-side search
    useEffect(() => {
        const q = (searchQuery || '').trim().toLowerCase();
        if (!q) {
            setUsers(allUsers);
            return;
        }

        const timeout = setTimeout(() => {
            const results = allUsers.filter(u => {
                return (
                    u.name?.toLowerCase().includes(q) ||
                    u.email?.toLowerCase().includes(q)
                );
            });
            setUsers(results);
        }, 250);

        return () => clearTimeout(timeout);
    }, [searchQuery, allUsers]);

    // Load messages when user is selected
    useEffect(() => {
        const loadMessages = async () => {
            if (selectedUser && currentUserId) {
                try {
                    const response = await axios.get(
                        `/api/users/${currentUserId}/messages/${selectedUser.id}`
                    );
                    setMessages(response.data);
                } catch (error) {
                    console.error('Failed to fetch messages:', error);
                    setMessages([]);
                }
            }
        };

        loadMessages();
    }, [selectedUser, currentUserId]);

    // Scroll to latest message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Listen for incoming messages
    useEffect(() => {
        const handleMessageReceived = (message) => {
            // Only update messages if the incoming message is part of the selected chat
            if (selectedUser && (message.senderId === selectedUser.id && message.receiverId === currentUserId)) {
                setMessages(prev => {
                    // avoid duplicates by id
                    if (prev.some(m => m.id === message.id)) return prev;
                    return [...prev, message];
                });
            }
        };

        const handleMessageSent = (message) => {
            // Received confirmation that a message sent by this client was saved
            // If conversation with this user is open, append if not present
            if (selectedUser && (message.receiverId === selectedUser.id && message.senderId === currentUserId)) {
                setMessages(prev => {
                    if (prev.some(m => m.id === message.id)) return prev;
                    // remove optimistic tmp message(s) with same text
                    const filtered = prev.filter(m => !(String(m.id).startsWith('tmp-') && m.text === message.text));
                    return [...filtered, message];
                });
            }
        };

        const handleUserTyping = (data) => {
            if (selectedUser && data.senderId === selectedUser.id) {
                setTyping(true);
            }
        };

        const handleUsersUpdated = (onlineUserIds) => {
            // Update online status of users
            setUsers(prevUsers =>
                prevUsers.map(user => ({
                    ...user,
                    isOnline: onlineUserIds.includes(String(user.id))
                }))
            );
        };

        socket.on('message-received', handleMessageReceived);
        socket.on('message-sent', handleMessageSent);
        socket.on('user-typing', handleUserTyping);
        socket.on('users-updated', handleUsersUpdated);

        return () => {
            socket.off('message-received', handleMessageReceived);
            socket.off('message-sent', handleMessageSent);
            socket.off('user-typing', handleUserTyping);
            socket.off('users-updated', handleUsersUpdated);
        };
    }, [selectedUser, currentUserId]);

    const handleSendMessage = async () => {
        if ((!newMessage.trim() && !selectedImage) || !selectedUser) return;

        // optimistic UI (supports images)
        const optimisticMessage = {
            id: `tmp-${Date.now()}`,
            text: newMessage,
            image: selectedImage || null,
            senderId: currentUserId,
            receiverId: selectedUser.id,
            sender: { id: currentUserId, name: currentUser?.name || 'You', avatar: currentUser?.avatar || 'xbot1.jpeg' },
            receiver: selectedUser,
            createdAt: new Date().toISOString()
        };
        setMessages(prev => [...prev, optimisticMessage]);
        const textToSend = newMessage;
        const imageToSend = selectedImage || null;
        setNewMessage('');
        setSelectedImage(null);
        if (attachInputRef.current) attachInputRef.current.value = '';
        setTyping(false);

        try {
            const resp = await axios.post('/api/messages', {
                senderId: currentUserId,
                receiverId: selectedUser.id,
                text: textToSend,
                image: imageToSend
            });

            const saved = resp.data;
            // Replace optimistic messages that match with the saved message (avoid duplicates)
            setMessages(prev => {
                const filtered = prev.filter(m => !(String(m.id).startsWith('tmp-') && (m.text === saved.text || (saved.image && m.image === saved.image))));
                return [...filtered, saved];
            });
        } catch (err) {
            console.error('Failed to send message via API, falling back to socket:', err);
            // fallback to socket emit
            try {
                socket.emit('send-message', {
                    senderId: currentUserId,
                    receiverId: selectedUser.id,
                    text: textToSend,
                    image: imageToSend
                });
            } catch (err2) {
                console.error('Socket fallback failed:', err2);
                alert('Failed to send message');
            }
        }
    };

    const handleTyping = () => {
        if (selectedUser && currentUserId) {
            socket.emit('user-typing', {
                senderId: currentUserId,
                receiverId: selectedUser.id
            });

            // Clear typing indicator after 3 seconds
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
            typingTimeoutRef.current = setTimeout(() => {
                setTyping(false);
            }, 3000);
        }
    };

    const handleImageAttach = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            setSelectedImage(ev.target.result);
        };
        reader.readAsDataURL(file);
    };
    // Call handling functions
    const initiateCall = async (type) => {
        if (!selectedUser) {
            alert('Please select a user to call');
            return;
        }

        setCallType(type);

        try {
            // Get user media
            const constraints = {
                audio: true,
                video: type === 'video'
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            localStreamRef.current = stream;

            // Display local video
            if (localVideoRef.current && type === 'video') {
                localVideoRef.current.srcObject = stream;
            }

            // Create peer connection
            const peer = new SimplePeer({
                initiator: true,
                trickleIce: true,
                stream: stream,
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:stun1.l.google.com:19302' }
                    ]
                }
            });

            peerRef.current = peer;

            peer.on('signal', data => {
                socket.emit('call-signal', {
                    to: selectedUser.id,
                    from: currentUserId,
                    signal: data,
                    type: type
                });
            });

            peer.on('stream', stream => {
                // Attach incoming stream to the correct element depending on call type
                const localCallType = type;
                if (localCallType === 'video') {
                    if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== stream) {
                        remoteVideoRef.current.srcObject = stream;
                    }
                } else {
                    if (remoteAudioRef.current && remoteAudioRef.current.srcObject !== stream) {
                        remoteAudioRef.current.srcObject = stream;
                        // attempt to play (some browsers may require user interaction)
                        remoteAudioRef.current.play?.().catch(() => {});
                    }
                }
            });

            peer.on('error', err => {
                console.error('Peer error:', err);
                endCall();
            });

            // Notify the other user
            socket.emit('call-initiated', {
                to: selectedUser.id,
                from: currentUserId,
                type: type
            });

            setInCall(true);
        } catch (error) {
            console.error('Failed to get media:', error);
            alert('Unable to access camera/microphone. Please check permissions.');
        }
    };

    const answerCall = async () => {
        const type = incomingCall?.type || 'audio';
        setCallType(type);

        try {
            const constraints = {
                audio: true,
                video: type === 'video'
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            localStreamRef.current = stream;

            if (localVideoRef.current && type === 'video') {
                localVideoRef.current.srcObject = stream;
            }

            const peer = new SimplePeer({
                initiator: false,
                trickleIce: true,
                stream: stream,
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:stun1.l.google.com:19302' }
                    ]
                }
            });

            peerRef.current = peer;

            if (incomingCall && incomingCall.signal) {
                peer.signal(incomingCall.signal);
            }

            peer.on('signal', data => {
                socket.emit('call-answer', {
                    to: incomingCall?.from || selectedUser?.id,
                    from: currentUserId,
                    signal: data
                });
            });

            peer.on('stream', stream => {
                const localCallType = type;
                if (localCallType === 'video') {
                    if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== stream) {
                        remoteVideoRef.current.srcObject = stream;
                    }
                } else {
                    if (remoteAudioRef.current && remoteAudioRef.current.srcObject !== stream) {
                        remoteAudioRef.current.srcObject = stream;
                        remoteAudioRef.current.play?.().catch(() => {});
                    }
                }
            });

            peer.on('error', err => {
                console.error('Peer error:', err);
                endCall();
            });

            setInCall(true);
            setIncomingCall(null);
        } catch (error) {
            console.error('Failed to get media:', error);
            alert('Unable to access camera/microphone. Please check permissions.');
        }
    };

    const endCall = useCallback(() => {
        if (peerRef.current) {
            peerRef.current.destroy();
            peerRef.current = null;
        }

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
            localStreamRef.current = null;
        }

        if (localVideoRef.current) {
            localVideoRef.current.srcObject = null;
        }

        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
        }
        if (remoteAudioRef.current) {
            remoteAudioRef.current.pause?.();
            remoteAudioRef.current.srcObject = null;
        }

        setInCall(false);
        setCallType(null);
        setIncomingCall(null);

        if (selectedUser) {
            socket.emit('call-ended', {
                to: selectedUser.id,
                from: currentUserId
            });
        }
    }, [selectedUser, currentUserId]);

    // Listen for incoming calls
    useEffect(() => {
        const handleCallInitiated = (data) => {
            if (data.to === currentUserId) {
                const fromUser = users.find(u => u.id === data.from);
                if (fromUser) {
                    setSelectedUser(fromUser);
                }
                setIncomingCall({ from: data.from, type: data.type, signal: data.signal });
                setCallType(data.type);
            }
        };

        const handleCallSignal = (data) => {
            if (data.to === currentUserId && peerRef.current) {
                peerRef.current.signal(data.signal);
            }
        };

        const handleCallAnswer = (data) => {
            if (data.to === currentUserId && peerRef.current) {
                peerRef.current.signal(data.signal);
            }
        };

        const handleCallEnded = (data) => {
            if (data.to === currentUserId) {
                endCall();
                alert('The other user ended the call');
            }
        };

        socket.on('call-initiated', handleCallInitiated);
        socket.on('call-signal', handleCallSignal);
        socket.on('call-answer', handleCallAnswer);
        socket.on('call-ended', handleCallEnded);

        return () => {
            socket.off('call-initiated');
            socket.off('call-signal');
            socket.off('call-answer');
            socket.off('call-ended');
        };
    }, [currentUserId, users, endCall]);

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    if (loading) {
        return <div className="messaging-container">Loading...</div>;
    }

    return (
        <div className="message-page">  <a href='home' style={{textDecoration:"none",color:'green',fontFamily:'fantasy'}}>Back</a>
            <div className="chat-container">
                {/* Main chat */}
                <main className={`chat-main ${selectedUser ? 'chat-open' : ''}`}>
                    {/* When no user is selected, show a centered users grid (sidebar removed) */}
                    {!selectedUser && (
                        <div className="users-center">
                            <div className="users-column">
                                <h3 style={{ textAlign: 'center',color:"green",fontWeight:'900' }}>Chats</h3>
                                <div className="input-container"style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                                    <input
                                        type="text"
                                        id='input-field'
                                        placeholder="Search users..."
                                        className="users-search"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        style={{ width: '100%', maxWidth: 420 }}
                                    />
                                    <img src={pinter}alt='trial' className="input-icon"/>

                                </div>

                                <div className="users-grid">
                                    {users.length === 0 ? (
                                        <div className="no-users" style={{color:"green",fontWeight:"bolder"}}>No users available</div>
                                    ) : (
                                        users.map(user => (
                                            <div
                                                key={user.id}
                                                className={`contact-item center-item ${selectedUser?.id === user.id ? 'active' : ''}`}
                                                onClick={() => {
                                                    setSelectedUser(user);
                                                    setTimeout(() => inputRef.current?.focus(), 50);
                                                }}
                                            >
                                                <div style={{ position: 'relative' }}>
                                                    <img src={user.avatar || 'xbot1.jpeg'} alt={user.name} />
                                                    <span className={`online-badge ${user.isOnline ? 'online' : ''}`} title={user.isOnline ? 'Online' : 'Offline'} />
                                                </div>

                                                <div style={{ minWidth: 0 }}>
                                                    <div className="contact-name">{user.name}</div>
                                                    <div className="contact-meta">{user.email}</div>
                                                    {user.lastMessage && <div className="contact-last">{user.lastMessage}</div>}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedUser ? (
                        <>
                            <div className="chat-header">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <button className="btn-link" onClick={() => setSelectedUser(null)} style={{ fontSize: 18 }}>←</button>
                                    <div className="chat-user-info">
                                        <img src={selectedUser.avatar || 'xbot1.jpeg'} alt={selectedUser.name} className="chat-avatar" />
                                        <div>
                                            <div className="title">{selectedUser.name}</div>
                                            <div className="subtitle">Active now</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="chat-actions">
                                    {!inCall && !incomingCall && (
                                        <>
                                            <button onClick={() => initiateCall('audio')} className="call-btn">☎️</button>
                                            <button onClick={() => initiateCall('video')} className="call-btn">📹</button>
                                        </>
                                    )}
                                    <button className="chat-action-btn">ℹ️</button>
                                </div>
                            </div>

                            <div className="messages-area">
                                {messages.length === 0 ? (
                                    <div className="no-messages">
                                        <h4 >No messages yet</h4>
                                        <p>Start a conversation with {selectedUser.name}</p>
                                    </div>
                                ) : (
                                    <div className="messages-list">
                                        {messages.map((msg, index) => {
                                            const isSender = msg.senderId === currentUserId;
                                            const showDate = index === 0 || formatDate(messages[index - 1].createdAt) !== formatDate(msg.createdAt);

                                            return (
                                                <div key={msg.id || index}>
                                                    {showDate && <div className="date-divider">{formatDate(msg.createdAt)}</div>}
                                                    <div className={`message ${isSender ? 'sent' : 'received'}`}>
                                                        {!isSender && <img src={msg.sender?.avatar || 'xbot1.jpeg'} alt={msg.sender?.name} className="message-avatar" />}
                                                        <div className="message-content">
                                                            {msg.image && <img src={msg.image} className="message-image" alt="attachment" />}
                                                            <div className="message-bubble">{msg.text}</div>
                                                            <div className="message-meta">{formatTime(msg.createdAt)}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        {typing && (
                                            <div className="typing-indicator"><span></span><span></span><span></span></div>
                                        )}

                                        <div ref={messagesEndRef} />
                                    </div>
                                )}
                            </div>

                            <div className="message-input-area">
                                <input type="file" ref={attachInputRef} style={{display:'none'}} onChange={handleImageAttach} accept="image/*" />
                                <button onClick={() => attachInputRef.current?.click()} className="message-attach" title="Attach">📎</button>
                                {selectedImage && (
                                    <div className="image-preview"><img src={selectedImage} alt="preview" style={{maxWidth:120,borderRadius:8}} /></div>
                                )}

                                <input
                                    type="text"
                                    placeholder="Aa"
                                    ref={inputRef}
                                    value={newMessage}
                                    onChange={(e) => { setNewMessage(e.target.value); handleTyping(); }}
                                    onKeyPress={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                                    className="message-input"
                                />

                                <div className="message-actions">
                                    <button onClick={handleSendMessage} className="message-send" disabled={!newMessage.trim() && !selectedImage}>➤</button>
                                </div>
                            </div>

                            {/* Incoming Call Modal */}
                            {incomingCall && (
                                <div className="incoming-call-modal">
                                    <div className="incoming-call-content">
                                        <h3>Incoming {callType} call from {selectedUser?.name}</h3>
                                        <div className="call-buttons">
                                            <button onClick={answerCall} className="btn-accept-call">✓ Accept</button>
                                            <button onClick={endCall} className="btn-reject-call">✕ Reject</button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Call Interface */}
                            {inCall && (
                                <div className="call-interface">
                                    <div className="video-container">
                                        {callType === 'video' && (
                                            <>
                                                <video ref={remoteVideoRef} autoPlay playsInline className="remote-video" />
                                                <video ref={localVideoRef} autoPlay playsInline muted className="local-video" />
                                            </>
                                        )}

                                        {callType === 'audio' && (
                                            <div className="audio-call-info"><div className="audio-icon">📞</div><h3>{selectedUser?.name}</h3><p>Audio call in progress</p><audio ref={remoteAudioRef} autoPlay /></div>
                                        )}
                                    </div>

                                    <div className="call-controls"><button onClick={endCall} className="btn-end-call">🔴 End Call</button></div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="no-chat-selected">
                            <div className="empty-state">
                                <h2>Select a chat to start messaging</h2>
                                <p>Choose from your contacts or start a new conversation</p>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}

export default Message;
