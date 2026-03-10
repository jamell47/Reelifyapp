import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import '../profile.css';

function Profile() {
    const navigate = useNavigate();
    const { userId } = useParams();
    const [profileUser, setProfileUser] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [userPosts, setUserPosts] = useState([]);
    const [friendCount, setFriendCount] = useState(0);
    const [isFriend, setIsFriend] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                setCurrentUser(JSON.parse(storedUser));
            } catch (error) {
                console.error('Error parsing user:', error);
            }
        }
    }, []);

    useEffect(() => {
        const fetchProfileData = async () => {
            if (!userId) return;
            try {
                // Fetch user profile
                const usersResponse = await axios.get('/api/users');
                const user = usersResponse.data.find(u => u.id === parseInt(userId));
                if (user) {
                    setProfileUser(user);
                }

                // Fetch user's posts
                const postsResponse = await axios.get('/api/posts');
                const posts = postsResponse.data.filter(p => p.userId === parseInt(userId));
                setUserPosts(posts);

                // Count friends (accepted friend requests)
                try {
                    const friendsResponse = await axios.get(`/api/friend-requests/${userId}/accepted`);
                    setFriendCount(friendsResponse.data.length);
                } catch (error) {
                    console.error('Failed to fetch friend count:', error);
                }

                // Check if already friends
                if (currentUser && currentUser.id !== parseInt(userId)) {
                    try {
                        const friendCheckResponse = await axios.get(
                            `/api/friend-requests/${currentUser.id}/${userId}/status`
                        );
                        setIsFriend(friendCheckResponse.data.isFriend);
                    } catch (error) {
                        console.error('Failed to check friend status:', error);
                    }
                }

                setLoading(false);
            } catch (error) {
                console.error('Failed to fetch profile data:', error);
                setLoading(false);
            }
        };

        fetchProfileData();
    }, [userId, currentUser]);

    const handleSendFriendRequest = async () => {
        if (!currentUser) return;
        try {
            await axios.post('/api/friend-requests', {
                senderId: currentUser.id,
                receiverId: parseInt(userId)
            });
            alert('Friend request sent!');
        } catch (error) {
            console.error('Failed to send friend request:', error);
            alert(error.response?.data?.message || 'Failed to send friend request');
        }
    };

    if (loading) {
        return <div className="profile-container">Loading...</div>;
    }

    if (!profileUser) {
        return <div className="profile-container">User not found</div>;
    }

    return (
        <div className="profile-wrapper">
            <header className="profile-header">
                <button onClick={() => navigate(-1)} className="back-button">Back</button>
                <h1>Profile</h1>
            </header>

            <div className="profile-container">
                {/* Profile Header */}
                <div className="profile-card">
                    <div className="profile-cover"></div>
                    <div className="profile-info">
                        <img src={profileUser.avatar || 'https://via.placeholder.com/120'} alt={profileUser.name} className="profile-avatar" />
                        <div className="profile-details">
                            <h2>{profileUser.name}</h2>
                            <p>{profileUser.email}</p>
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="profile-stats">
                        <div className="stat">
                            <span className="stat-value">{userPosts.length}</span>
                            <span className="stat-label">Posts</span>
                        </div>
                        <div className="stat">
                            <span className="stat-value">{friendCount}</span>
                            <span className="stat-label">Friends</span>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    {currentUser && currentUser.id !== profileUser.id && (
                        <div className="profile-actions">
                            {!isFriend ? (
                                <button onClick={handleSendFriendRequest} className="btn-add-friend">
                                    👥 Add Friend
                                </button>
                            ) : (
                                <button className="btn-friend-added" disabled>
                                    ✓ Friends
                                </button>
                            )}
                            <button className="btn-message">
                                💬 Message
                            </button>
                        </div>
                    )}
                </div>

                {/* User Posts */}
                <div className="profile-posts">
                    <h3>Posts ({userPosts.length})</h3>
                    {userPosts.length === 0 ? (
                        <p className="no-posts">No posts yet</p>
                    ) : (
                        userPosts.map(post => (
                            <div key={post.id} className="profile-post-card">
                                <div className="post-header">
                                    <img src={profileUser.avatar || 'https://via.placeholder.com/40'} alt={profileUser.name} className="post-avatar" />
                                    <div className="post-meta">
                                        <h4>{profileUser.name}</h4>
                                        <span className="post-time">
                                            {new Date(post.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <div className="post-content">
                                    <p>{post.text}</p>
                                </div>
                                {post.image && (
                                    <img src={post.image} alt="Post" className="post-image" />
                                )}
                                <div className="post-stats">
                                    <span>👍 {post.likes} Likes</span>
                                    <span>💬 {post.comments?.length || 0} Comments</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

export default Profile;
