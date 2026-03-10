import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from 'react-router-dom';
// import bot from '../xbot3.pjeg'
import axios from 'axios';
import socket from './socket';
import CommandPalette from './components/CommandPalette';
import EmojiPicker from './components/EmojiPicker';
import Homee from './home.jpg';
import Message from './messages.jpg'
import Friend from './friend.svg'
import Ring from './ring.png'
import Account from './account2.png'
import Like from './like.svg'
import Share from './share.jpg'
import Comment from './message2.png'


function Home() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [postText, setPostText] = useState("");
    const [selectedImage, setSelectedImage] = useState(null);
    const [currentUserId, setCurrentUserId] = useState(null); 
    const [currentUser, setCurrentUser] = useState(null);
    const [menuOpen, setMenuOpen] = useState(null); // Track which post's menu is open
    const fileInputRef = useRef(null);

    // Long-press emoji picker state
    const [emojiPicker, setEmojiPicker] = useState({ open: false, postId: null, x: 0, y: 0 });
    const longPressTimer = useRef(null);
    const longPressActive = useRef(false);

    // Clean up long-press timer on unmount
    useEffect(() => {
        return () => {
            if (longPressTimer.current) {
                clearTimeout(longPressTimer.current);
                longPressTimer.current = null;
            }
        };
    }, []);

    useEffect(() => {
        // Get current user from localStorage
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setCurrentUserId(user.id);
                setCurrentUser(user);
                // Announce presence to socket
                if (socket && socket.emit) socket.emit('user-join', user.id);
            } catch (error) {
                console.error('Error parsing user:', error);
            }
        }
        fetchPosts();
    }, []);

    // Listen for new posts from other users in real-time
    useEffect(() => {
        const handleNewPost = (newPost) => {
            if (!newPost) return;
            
            const formattedPost = {
                ...newPost,
                liked: false,
                showComments: false,
                commentText: "",
                comments: Array.isArray(newPost.comments) ? newPost.comments : []
            };
            
            // Add new post to the top of the feed
            setItems(prevItems => [formattedPost, ...prevItems]);
        };

        socket.on('post-created', handleNewPost);
        return () => socket.off('post-created', handleNewPost);
    }, []);

    const fetchPosts = async () => {
        try {
            const response = await axios.get('/api/posts');
            const posts = response.data;
            setItems(posts.map(post => ({
                ...post,
                liked: false,
                showComments: false,
                commentText: "",
                comments: Array.isArray(post.comments) ? post.comments : []
            })));
        } catch (error) {
            console.error('Failed to fetch posts:', error);
        }
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                setSelectedImage(e.target.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handlePost = async () => {
        if (postText.trim() || selectedImage) {
            try {
                // Save post to database (include userId so frontend/backends can associate)
                const response = await axios.post('/api/posts', {
                    text: postText,
                    image: selectedImage || null,
                    userId: currentUserId
                });

                const newPost = {
                    ...response.data,
                    userId: currentUserId,
                    authorName: currentUser?.name || null,
                    liked: false,
                    showComments: false,
                    commentText: "",
                    comments: []
                };

                // Emit the new post to all connected users via Socket.io
                if (socket && socket.emit) {
                    // include authorName so other clients can show the poster's name immediately
                    socket.emit('new-post', newPost);
                }

                setItems([newPost, ...items]);
                setPostText("");
                setSelectedImage(null);
                if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                }
            } catch (error) {
                console.error('Failed to create post:', error);
                const msg = error?.response?.data?.error || error?.response?.data?.message || error.message || 'Failed to create post';
                alert(msg);
            }
        }
    };

    const handleLike = async (id) => {
        try {
            const post = items.find(p => p.id === id);
            if (!post) return;

            if (post.liked) {
                // Unlike
                await axios.put(`/api/posts/${id}/unlike`);
            } else {
                // Like
                await axios.put(`/api/posts/${id}/like`);
            }

            // Update local state
            setItems(items.map(item =>
                item.id === id ? {
                    ...item,
                    likes: item.liked ? item.likes - 1 : item.likes + 1,
                    liked: !item.liked
                } : item
            ));

            // Create notification if liking and current user exists
            if (!post.liked && currentUserId) {
                try {
                    await axios.post('/api/notifications', {
                        userId: post.userId || 1, // Use post creator's ID or default
                        type: 'like',
                        fromUserId: currentUserId,
                        postId: id,
                        message: 'Someone liked your post'
                    });
                } catch (notifError) {
                    console.error('Failed to create notification:', notifError);
                }
            }
        } catch (error) {
            console.error('Failed to like post:', error);
        }
    };

    const handleCommentToggle = (id) => {
        setItems(items.map(item =>
            item.id === id ? { ...item, showComments: !item.showComments } : item
        ));
    };

    const handleCommentChange = (id, text) => {
        setItems(items.map(item =>
            item.id === id ? { ...item, commentText: text } : item
        ));
    };

    const handleAddComment = async (id) => {
        const post = items.find(p => p.id === id);
        if (!post || !post.commentText.trim()) return;

        try {
            // Save comment to database with current user id so backend can attach name/avatar
            const response = await axios.post(`/api/posts/${id}/comments`, {
                comment: post.commentText,
                userId: currentUserId
            });

            const updatedPost = response.data;

            // Update local state with returned post (contains comments array)
            setItems(items.map(item => item.id === id ? { ...item, comments: Array.isArray(updatedPost.comments) ? updatedPost.comments : [] , commentText: '' } : item));

            // Create notification if commenting and current user exists
            if (currentUserId) {
                try {
                    await axios.post('/api/notifications', {
                        userId: post.userId || 1,
                        type: 'comment',
                        fromUserId: currentUserId,
                        postId: id,
                        message: 'Someone commented on your post'
                    });
                } catch (notifError) {
                    console.error('Failed to create notification:', notifError);
                }
            }
        } catch (error) {
            console.error('Failed to add comment:', error);
            alert('Failed to add comment');
        }
    };

    const handleShare = (item) => {
        if (navigator.share) {
            navigator.share({
                title: 'ChatBolt Post',
                text: item.text,
                url: window.location.href
            });
        } else {
            alert('Share not supported on this device');
        }
    };

    const handleSavePost = (item) => {
        // Create a downloadable link for the post content
        const postContent = `${item.text}\n\nPosted by: ${item.user?.name || item.authorName || 'User'}\n\n${item.image ? 'Image included' : ''}`;
        const blob = new Blob([postContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `post_${item.id}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setMenuOpen(null); // Close menu
    };

    const handleDeletePost = async (item) => {
        if (!currentUserId || item.userId !== currentUserId) {
            alert('You can only delete your own posts');
            return;
        }

        if (!confirm('Are you sure you want to delete this post?')) return;

        try {
            await axios.delete(`/api/posts/${item.id}`, {
                data: { userId: currentUserId }
            });
            // Remove post from local state
            setItems(items.filter(p => p.id !== item.id));
            setMenuOpen(null); // Close menu
        } catch (error) {
            console.error('Failed to delete post:', error);
            alert('Failed to delete post');
        }
    };

    const toggleMenu = (postId) => {
        setMenuOpen(menuOpen === postId ? null : postId);
    };

    // Long-press start handler (mouse & touch)
    const startLongPress = (event, postId) => {
        try {
            // Determine coordinates robustly (mouse or touch)
            let x = 0, y = 0;
            if (event && typeof event.clientX === 'number' && typeof event.clientY === 'number') {
                x = event.clientX;
                y = event.clientY;
            } else if (event && event.touches && event.touches[0]) {
                x = event.touches[0].clientX;
                y = event.touches[0].clientY;
            } else if (event && event.currentTarget && event.currentTarget.getBoundingClientRect) {
                const rect = event.currentTarget.getBoundingClientRect();
                x = rect.left + rect.width / 2;
                y = rect.top - 10;
            } else {
                // Fallback to top-left of viewport
                x = window.innerWidth / 2;
                y = 50;
            }

            longPressActive.current = false;
            if (longPressTimer.current) clearTimeout(longPressTimer.current);
            longPressTimer.current = setTimeout(() => {
                longPressActive.current = true;
                setEmojiPicker({ open: true, postId, x, y });
            }, 600); // 600ms long-press
        } catch (e) {
            console.error('Failed to start long press:', e);
        }
    };

    // Cancel long press
    const cancelLongPress = () => {
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    };

    // Emoji selected handler
    const handleEmojiSelect = async (emoji, postId) => {
        setEmojiPicker({ open: false, postId: null, x: 0, y: 0 });
        try {
            setItems(prev => prev.map(item => {
                if (item.id !== postId) return item;
                const reactions = { ...(item.reactions || {}) };
                reactions[emoji] = (reactions[emoji] || 0) + 1;
                return { ...item, reactions };
            }));

            // Notify backend (optional): send notification about reaction
            if (currentUserId) {
                await axios.post('/api/notifications', {
                    userId: items.find(i => i.id === postId)?.userId || 1,
                    type: 'reaction',
                    fromUserId: currentUserId,
                    postId,
                    message: `${currentUser?.name || 'Someone'} reacted ${emoji}`
                });
            }

            // Emit socket event for real-time updates
            if (socket && socket.emit) {
                socket.emit('post-react', { postId, emoji, userId: currentUserId });
            }
        } catch (error) {
            console.error('Failed to add reaction:', error);
        }
    };

    return (
        <div className="dashboard-wrapper">
            <header className="dashboard-header">
                <div className="header-left">
                    <h1 className="logo">Reelify</h1>
                    <span className="logo-sub">Creator Space</span>
                </div>
                <div className="header-center">
                    <input type="text" placeholder="Try 'Find a creator or post...' (Press /)" className="search-box" />
                    <button className="quick-btn" onClick={() => window.dispatchEvent(new Event('openCommandPalette'))}>⌘</button>
                </div>
                <div className="header-right">
                    <button onClick={() => navigate('/home')} className="header-icon"><img src={Homee} alt="home" style={{height:"50px",width:'55px',paddingRight:"25px"}}/></button>
                    <button onClick={() => navigate('/friend')} className="header-icon"><img src={Friend} alt="home" style={{height:"35px",width:'40px',paddingRight:"10px"}}/></button>
                    <button onClick={() => navigate('/message')} className="header-icon"><img src={Message} alt="home" style={{height:"35px",width:'30px',paddingRight:"0px"}}/></button>
                    <button onClick={() => navigate('/notification')} className="header-icon"><img src={Ring} alt="ring" style={{height:"35px",width:"45px",paddingRight:"0px"}}/></button>
                    <div className="profile-mini" onClick={() => navigate('/account')}>
                        <img src={Account} alt="You" />
                    </div>
                </div>
            </header>

            <div className="dashboard-container">
                {/* Left Sidebar */}
                <aside className="sidebar-left">
                    <div className="vertical-nav">
                        <button className="menu-item icon-only" title="Home" onClick={() => navigate('/home')}><img src={Homee} alt="home" style={{height:"50px",width:'55px',paddingRight:"2px"}}/></button>
                        <button className="menu-item icon-only" title="Friends" onClick={() => navigate('/friend')}><img src={Friend} alt="home" style={{height:"35px",width:'40px',paddingRight:"10px"}}/></button>
                        <button className="menu-item icon-only" title="Messages" onClick={() => navigate('/message')}><img src={Message} alt="home" style={{height:"35px",width:'30px',paddingRight:"0px"}}/></button>
                        <button className="menu-item icon-only" title="Notifications" onClick={() => navigate('/notification')}><img src={Ring} alt="ring" style={{height:"35px",width:"45px",paddingRight:"0px"}}/></button>
                        <button className="menu-item icon-only" title="Explore">🧭</button>
                        <button className="menu-item icon-only" title="Create" onClick={() => document.querySelector('.post-composer')?.scrollIntoView({behavior:'smooth'})}>✚</button>
                    </div>
                </aside>

                {/* Main Feed */}
                <main className="feed-main">
                    {/* Composer */}
                    <div className="post-composer floating">
                        <div className="composer-input-group">
                            <input
                                type="text"
                                placeholder="Create something awesome..."
                                value={postText}
                                onChange={(e) => setPostText(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handlePost(); }}
                                className="composer-input"
                            />
                        </div>
                        <div className="composer-actions">
                            <button onClick={() => fileInputRef.current.click()} className="composer-btn">📷</button>
                            <button className="composer-btn">🎵</button>
                            <button className="composer-btn">📍</button>
                            <button onClick={handlePost} className="btn-post-main" style={{color:'white'}}>Share</button>
                        </div>
                        {selectedImage && (
                            <div className="image-preview floating-preview">
                                <img src={selectedImage} alt="Preview" />
                                <button onClick={() => setSelectedImage(null)} className="btn-remove-preview">✕</button>
                            </div>
                        )}
                    </div>

                    <input
                        type="file"
                        accept="image/*"
                        capture="camera"
                        onChange={handleImageChange}
                        ref={fileInputRef}
                        style={{ display: "none" }}
                    />

                    {/* Posts Feed */}
                    <div className="posts-feed masonry">
                        {items.map((item) => (
                            <div key={item.id} className="post-card">
                                <div className="post-header">
                                                <img src={item.user?.avatar || item.authorAvatar || currentUser?.avatar || "xbot1.jpeg"} alt="Author" className="post-avatar" />
                                                <div className="post-meta">
                                                    <h4 className="post-author">{item.user?.name || item.authorName || (item.userId === currentUserId ? currentUser?.name : "User")}</h4>
                                                    <span className="post-time">{new Date(item.createdAt).toLocaleString()}</span>
                                                </div>
                                                <div className="post-menu-container">
                                                    <button onClick={() => toggleMenu(item.id)} className="post-menu">⋯</button>
                                                    {menuOpen === item.id && (
                                                        <div className="post-menu-dropdown">
                                                            <button onClick={() => handleSavePost(item)} className="menu-option">💾 Save to Phone</button>
                                                            {item.userId === currentUserId && (
                                                                <button onClick={() => handleDeletePost(item)} className="menu-option delete-option">🗑️ Delete Post</button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                <div className="post-content">
                                    <p>{item.text}</p>
                                </div>

                                {item.image && (
                                    <img src={item.image} alt="Post" className="post-image" />
                                )}

                                <div className="post-stats">
                                    <span>👍 {item.likes} {item.likes === 1 ? 'Like' : 'Likes'}</span>
                                    {item.reactions && Object.keys(item.reactions).length > 0 && (
                                        <span className="reactions-inline">
                                            {Object.entries(item.reactions).map(([emoji, count]) => (
                                                <span key={emoji} className="reaction-pill">{emoji} {count}</span>
                                            ))}
                                        </span>
                                    )}
                                    <span>{item.comments.length} {item.comments.length === 1 ? 'Comment' : 'Comments'}</span>
                                </div>

                                <div className="post-actions">
                                    <button
                                        onClick={() => { if (longPressActive.current) { longPressActive.current = false; return; } handleLike(item.id); }}
                                        onMouseDown={(e) => startLongPress(e, item.id)}
                                        onTouchStart={(e) => startLongPress(e, item.id)}
                                        onMouseUp={cancelLongPress}
                                        onMouseLeave={cancelLongPress}
                                        onTouchEnd={cancelLongPress}
                                        onContextMenu={(e)=>{e.preventDefault(); startLongPress(e, item.id);}}
                                        className={`post-action-btn ${item.liked ? 'liked' : ''}`}
                                    >
                                        <img src={Like}alt="like"style={{height:"20px",width:"20px"}}/>Like
                                    </button>
                                    <button
                                        onClick={() => handleCommentToggle(item.id)}
                                        className="post-action-btn"
                                    >
                                        <img src={Comment}alt="like" style={{height:"20px",width:"20px"}}/>Comment
                                    </button>
                                    <button
                                        onClick={() => handleShare(item)}
                                        className="post-action-btn"
                                    >
                                        <img src={Share}alt="like"style={{height:"20px",width:"20px"}}/>Share
                                    </button>
                                </div>

                                {item.showComments && (
                                    <div className="comments-section">
                                        <div className="comments-list">
                                            {((item.comments && item.comments.length) ? item.comments : []).map((comment, index) => {
                                                const isString = typeof comment === 'string';
                                                const c = isString ? { text: comment, name: 'User', avatar: 'xbot1.jpeg', createdAt: null } : comment;
                                                return (
                                            
                                            <div key={c.id ?? index} className="comment-item">
                                                        <img src={ 'xbot1.jpeg'} alt={c.name || 'User'} className="comment-avatar" />
                                                        <div className="comment-bubble">
                                                            <strong>{c.name || 'User'}</strong>
                                                            <p>{c.text}</p>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div className="comment-input-group">
                                            <img src={currentUser?.avatar || "xbot1.jpeg"} alt="Your Avatar" className="comment-avatar" />
                                            <input
                                                type="text"
                                                placeholder="Write a comment..."
                                                value={item.commentText}
                                                onChange={(e) => handleCommentChange(item.id, e.target.value)}
                                                className="comment-input"
                                            />
                                            <button
                                                onClick={() => handleAddComment(item.id)}
                                                className="comment-submit"
                                            >
                                                ➤
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                    {emojiPicker.open && (
                        <EmojiPicker x={emojiPicker.x} y={emojiPicker.y} onSelect={(emoji) => handleEmojiSelect(emoji, emojiPicker.postId)} onClose={() => setEmojiPicker({ open: false, postId: null, x: 0, y: 0 })} />
                    )}
                </main>

                {/* Right Sidebar */}
                <aside className="sidebar-right">
                    <div className="right-section">
                        <h4>Contacts Online</h4>
                        <div className="contact-list">
                            <div className="contact-item">
                                <div className="online-indicator"></div>
                                <img src="xbot1.jpeg" alt="Contact" />
                                <span>Joan Mutie</span>
                            </div>
                            <div className="contact-item">
                                <div className="online-indicator"></div>
                                <img src="xbot1.jpeg" alt="Contact" />
                                <span>Edna Queen</span>
                            </div>
                            <div className="contact-item">
                                <div className="online-indicator"></div>
                                <img src="xbot1.jpeg" alt="Contact" />
                                <span>Maddie</span>
                            </div>
                        </div>
                    </div>

                        <div className="right-section">
                        <h4>Suggested For You</h4>
                        <div className="suggestion-list">
                            {/** Simple client-side add friend handler toggles text */}
                            <SuggestionItem name="New User" mutuals={2} />
                            <SuggestionItem name="Another User" mutuals={5} />
                        </div>
                    </div>
                </aside>
            </div>
            <CommandPalette />
        </div>
    );
}

function SuggestionItem({ name, mutuals }) {
    const [requested, setRequested] = useState(false);
    return (
        <div className="suggestion-item">
            <img src="xbot1.jpeg" alt="User" />
            <div className="suggestion-info">
                <h5>{name}</h5>
                <p>{mutuals} mutual friends</p>
            </div>
            <button className="btn-add" onClick={() => setRequested(true)}>{requested ? '✓' : '+'}</button>
        </div>
    );
}

export default Home;
