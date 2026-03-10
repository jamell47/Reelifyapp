import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import socket from '../socket';

function Friend() {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [friendRequests, setFriendRequests] = useState([]);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [requestSent, setRequestSent] = useState({});

    useEffect(() => {
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setCurrentUserId(user.id);
            } catch (error) {
                console.error('Error parsing user:', error);
            }
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await axios.get('/api/users');
                // Filter out current user
                const filteredUsers = response.data.filter(user => user.id !== currentUserId);
                setUsers(filteredUsers);
            } catch (error) {
                console.error('Failed to fetch users:', error);
            }
        };

        const fetchFriendRequests = async () => {
            try {
                const response = await axios.get(`/api/friend-requests/${currentUserId}`);
                setFriendRequests(response.data);
            } catch (error) {
                console.error('Failed to fetch friend requests:', error);
            }
        };

        if (currentUserId) {
            fetchUsers();
            fetchFriendRequests();
            // announce presence to socket server so we can receive real-time events
            if (socket && socket.emit) socket.emit('user-join', currentUserId);
        }
    }, [currentUserId]);

    // Listen for incoming friend requests in real time
    useEffect(() => {
        const handleIncoming = (payload) => {
            // payload shape may be { request } (targeted) or { receiverId, request } (broadcast)
            const req = payload?.request || null;
            const receiverId = payload?.receiverId ?? req?.receiverId;
            if (!req || !receiverId) return;
            if (parseInt(receiverId) === parseInt(currentUserId)) {
                setFriendRequests(prev => [req, ...prev]);
            }
        };

        // Listen for friend request sent events
        const handleFriendRequestSent = (data) => {
            if (data.receiverId === currentUserId) {
                // Disable the add friend button for this user
                setRequestSent(prev => ({ ...prev, [data.senderId]: true }));
            }
        };

        // Listen for friend request accepted events
        const handleFriendRequestAccepted = (data) => {
            if (data.senderId === currentUserId) {
                // Update UI to show friends now
                setUsers(prev => 
                    prev.map(user => 
                        user.id === data.receiverId 
                            ? { ...user, isFriend: true }
                            : user
                    )
                );
                // Disable add friend button
                setRequestSent(prev => ({ ...prev, [data.receiverId]: true }));
            }
        };

        socket.on('friend-request-received', handleIncoming);
        socket.on('friend-request-sent', handleFriendRequestSent);
        socket.on('friend-request-accepted', handleFriendRequestAccepted);
        
        return () => {
            socket.off('friend-request-received', handleIncoming);
            socket.off('friend-request-sent', handleFriendRequestSent);
            socket.off('friend-request-accepted', handleFriendRequestAccepted);
        };
    }, [currentUserId]);

    const handleSendRequest = async (receiverId) => {
        try {
            await axios.post('/api/friend-requests', {
                senderId: currentUserId,
                receiverId
            });
            setRequestSent(prev => ({ ...prev, [receiverId]: true }));
            
            // Emit real-time event to notify receiver
            if (socket && socket.emit) {
                socket.emit('friend-request-sent', {
                    senderId: currentUserId,
                    receiverId: receiverId,
                    senderName: users.find(u => u.id === currentUserId)?.name || 'User'
                });
            }
            
            alert('Friend request sent!');
        } catch (error) {
            console.error('Failed to send friend request:', error);
            alert(error.response?.data?.message || 'Failed to send friend request');
        }
    };

    const handleAcceptRequest = async (requestId, senderId) => {
        try {
            await axios.put(`/api/friend-requests/${requestId}`, {
                status: 'accepted'
            });
            // Create notification for the other user
            await axios.post('/api/notifications', {
                userId: senderId,
                type: 'friend_request',
                fromUserId: currentUserId,
                message: `Your friend request was accepted`
            });
            
            // Emit real-time event for friend accepted
            if (socket && socket.emit) {
                socket.emit('friend-request-accepted', {
                    senderId: senderId,
                    receiverId: currentUserId,
                    receiverName: users.find(u => u.id === currentUserId)?.name || 'User'
                });
            }
            
            setFriendRequests(prev => prev.filter(r => r.id !== requestId));
            alert('Friend request accepted!');
        } catch (error) {
            console.error('Failed to accept friend request:', error);
            alert('Failed to accept friend request');
        }
    };

    const handleRejectRequest = async (requestId) => {
        try {
            await axios.put(`/api/friend-requests/${requestId}`, {
                status: 'rejected'
            });
            setFriendRequests(prev => prev.filter(r => r.id !== requestId));
            alert('Friend request rejected');
        } catch (error) {
            console.error('Failed to reject friend request:', error);
            alert('Failed to reject friend request');
        }
    };

    if (loading) {
        return <div className="friend-container">Loading...</div>;
    }

    return (
        <div className="friend-wrapper">
            <header className="friend-header">
                <div className="header-left">
                    <button onClick={() => navigate('/home')} className="back-button" style={{color:'green',fontFamily:'fantasy'}}>Back</button>
                    <h1 style={{color:'green',fontFamily:'unset'}}>Friends</h1>
                </div>
            </header>

            <div className="friend-container">
                {/* Friend Requests Section */}
                {friendRequests.length > 0 && (
                    <section className="friend-section">
                        <h2>Friend Requests ({friendRequests.length})</h2>
                        <div className="requests-list">
                            {friendRequests.map(request => (
                                <div key={request.id} className="friend-request-card">
                                    <div 
                                        className="request-user-info"
                                        onClick={() => navigate(`/profile/${request.sender.id}`)}
                                        style={{ cursor: 'pointer', flex: 1 }}
                                    >
                                        <img src={request.sender.avatar} alt={request.sender.name} className="request-avatar" />
                                        <div className="request-details">
                                            <h4>{request.sender.name}</h4>
                                            <p>{request.sender.email}</p>
                                        </div>
                                    </div>
                                    <div className="request-actions">
                                        <button
                                            onClick={() => handleAcceptRequest(request.id, request.senderId)}
                                            className="btn-accept"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            onClick={() => handleRejectRequest(request.id)}
                                            className="btn-reject"
                                        >
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* All Users Section */}
                <section className="friend-section">
                    <h2 style={{color:'green'}}>Add Friends ({users.length})</h2>
                    <div className="users-list">
                        {users.length === 0 ? (
                            <p className="no-users" style={{color:'green'}}>No users to add</p>
                        ) : (
                            users.map(user => (
                                <div key={user.id} className="user-card">
                                    <div 
                                        className="user-info"
                                        onClick={() => navigate(`/profile/${user.id}`)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <img src={user.avatar} alt={user.name} className="user-avatar" />
                                        <div className="user-details">
                                            <h4>{user.name}</h4>
                                            <p>{user.email}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleSendRequest(user.id)}
                                        disabled={requestSent[user.id]}
                                        className={`btn-send-request ${requestSent[user.id] ? 'sent' : ''}`}
                                    >
                                        {requestSent[user.id] ? 'Request Sent' : 'Add Friend'}
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}

export default Friend;
