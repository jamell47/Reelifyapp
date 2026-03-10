import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import socket from '../socket';
import './notification.css';

function Notification() {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all, unread, likes, comments, friends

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
        const fetchNotifications = async () => {
            if (!currentUserId) return;
            try {
                const response = await axios.get(`/api/notifications/${currentUserId}`);
                setNotifications(response.data);
            } catch (error) {
                console.error('Failed to fetch notifications:', error);
            }
        };

        if (currentUserId) {
            fetchNotifications();
        }
    }, [currentUserId]);

    useEffect(() => {
        // Listen for real-time notifications
        socket.on('notification-created', (notification) => {
            if (notification.userId === currentUserId) {
                setNotifications(prev => [notification, ...prev]);
            }
        });

        socket.on('friend-request-received', (data) => {
            if (data.receiverId === currentUserId) {
                // Add notification for friend request
                const notification = {
                    id: Math.random(),
                    userId: currentUserId,
                    type: 'friend_request',
                    fromUserId: data.request.senderId,
                    message: `${data.request.sender.name} sent you a friend request`,
                    read: false,
                    createdAt: new Date().toISOString()
                };
                setNotifications(prev => [notification, ...prev]);
            }
        });

        return () => {
            socket.off('notification-created');
            socket.off('friend-request-received');
        };
    }, [currentUserId]);

    const handleMarkAsRead = async (notificationId) => {
        try {
            await axios.put(`/api/notifications/${notificationId}/read`);
            setNotifications(prev =>
                prev.map(notif =>
                    notif.id === notificationId ? { ...notif, read: true } : notif
                )
            );
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    };

    const handleAcceptFriendRequest = async (notification) => {
        try {
            // Find the friend request in the database
            const response = await axios.get(`/api/friend-requests/${notification.fromUserId}/${currentUserId}`);
            const friendRequest = response.data;
            
            // Accept the friend request
            await axios.put(`/api/friend-requests/${friendRequest.id}`, {
                status: 'accepted'
            });

            // Update notification as read
            await handleMarkAsRead(notification.id);

            // Remove from notifications list
            setNotifications(prev => prev.filter(n => n.id !== notification.id));

            alert('Friend request accepted!');
        } catch (error) {
            console.error('Failed to accept friend request:', error);
            alert('Failed to accept friend request');
        }
    };

    const handleDeclineFriendRequest = async (notification) => {
        try {
            // Find the friend request in the database
            const response = await axios.get(`/api/friend-requests/${notification.fromUserId}/${currentUserId}`);
            const friendRequest = response.data;
            
            // Reject the friend request
            await axios.put(`/api/friend-requests/${friendRequest.id}`, {
                status: 'rejected'
            });

            // Update notification as read
            await handleMarkAsRead(notification.id);

            // Remove from notifications list
            setNotifications(prev => prev.filter(n => n.id !== notification.id));

            alert('Friend request declined');
        } catch (error) {
            console.error('Failed to decline friend request:', error);
            alert('Failed to decline friend request');
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            // Mark all unread notifications as read
            const unreadNotifications = notifications.filter(n => !n.read);
            await Promise.all(
                unreadNotifications.map(n => 
                    axios.put(`/api/notifications/${n.id}/read`)
                )
            );
            setNotifications(prev => prev.map(notif => ({ ...notif, read: true })));
        } catch (error) {
            console.error('Failed to mark all as read:', error);
        }
    };

    const getFilteredNotifications = () => {
        switch (filter) {
            case 'unread':
                return notifications.filter(n => !n.read);
            case 'likes':
                return notifications.filter(n => n.type === 'like');
            case 'comments':
                return notifications.filter(n => n.type === 'comment');
            case 'friends':
                return notifications.filter(n => n.type === 'friend_request');
            default:
                return notifications;
        }
    };

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'like':
                return '👍';
            case 'comment':
                return '💬';
            case 'friend_request':
                return '👥';
            default:
                return '🔔';
        }
    };

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    };

    const filteredNotifications = getFilteredNotifications();

    if (loading) {
        return <div className="notification-container">Loading...</div>;
    }

    return (
        <div className="notification-wrapper">
            <header className="notification-header">
                <div className="header-left">
                    <button onClick={() => navigate('/home')} className="back-button" style={{color:'green'}}>◀Back</button>
                    <h1 style={{color:'green'}}>Notifications</h1>
                </div>
                {notifications.some(n => !n.read) && (
                    <button onClick={handleMarkAllAsRead} className="mark-read-btn">
                        Mark all as read
                    </button>
                )}
            </header>

            <div className="notification-container">
                {/* Filter Tabs */}
                <div className="notification-filters">
                    <button
                    style={{color:'green'}}
                        className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
                        onClick={() => setFilter('all')}
                    >
                        All
                    </button>
                    <button
                      style={{color:'green'}}
                        className={`filter-tab ${filter === 'unread' ? 'active' : ''}`}
                        onClick={() => setFilter('unread')}
                    >
                        Unread
                    </button>
                    <button
                      style={{color:'green'}}
                        className={`filter-tab ${filter === 'likes' ? 'active' : ''}`}
                        onClick={() => setFilter('likes')}
                    >
                        Likes
                    </button>
                    <button
                      style={{color:'green'}}
                        className={`filter-tab ${filter === 'comments' ? 'active' : ''}`}
                        onClick={() => setFilter('comments')}
                    >
                        Comments
                    </button>
                    <button
                      style={{color:'green'}}
                        className={`filter-tab ${filter === 'friends' ? 'active' : ''}`}
                        onClick={() => setFilter('friends')}
                    >
                        Friend Requests
                    </button>
                </div>

                {/* Notifications List */}
                <div className="notifications-list">
                    {filteredNotifications.length === 0 ? (
                        <div className="no-notifications">
                            <p>No {filter !== 'all' ? filter : ''} notifications</p>
                        </div>
                    ) : (
                        filteredNotifications.map(notification => (
                            <div
                                key={notification.id}
                                className={`notification-item ${!notification.read ? 'unread' : ''}`}
                            >
                                <div className="notification-icon">
                                    {getNotificationIcon(notification.type)}
                                </div>
                                <div className="notification-content">
                                    <p className="notification-message">{notification.message}</p>
                                    <span className="notification-time">
                                        {formatTime(notification.createdAt)}
                                    </span>
                                </div>

                                {/* Friend Request Actions */}
                                {notification.type === 'friend_request' && (
                                    <div className="notification-actions">
                                        <button
                                            onClick={() => handleAcceptFriendRequest(notification)}
                                            className="btn-accept-notif"
                                        >
                                            ✓ Accept
                                        </button>
                                        <button
                                            onClick={() => handleDeclineFriendRequest(notification)}
                                            className="btn-decline-notif"
                                        >
                                            ✕ Decline
                                        </button>
                                    </div>
                                )}

                                {notification.type !== 'friend_request' && !notification.read && (
                                    <div
                                        className="notification-badge"
                                        onClick={() => handleMarkAsRead(notification.id)}
                                    ></div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

export default Notification;
