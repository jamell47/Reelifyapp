import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import socket from './socket';
import './account.css';

function Account() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const videoRef = useRef(null);
    const cameraStreamRef = useRef(null);
    
    const [currentUser, setCurrentUser] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [previewImage, setPreviewImage] = useState(null); // base64 preview for cropping
    const [cropModalOpen, setCropModalOpen] = useState(false);
    const [uploadError, setUploadError] = useState('');
    
    const [showEditModal, setShowEditModal] = useState(false);
    const [showPrivacyModal, setShowPrivacyModal] = useState(false);
    const [editForm, setEditForm] = useState({
        name: '',
        email: '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [privacyForm, setPrivacyForm] = useState({
        name: '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [editError, setEditError] = useState('');
    const [editSuccess, setEditSuccess] = useState('');
    const [privacyError, setPrivacyError] = useState('');
    const [privacySuccess, setPrivacySuccess] = useState('');
    const [settings, setSettings] = useState({
        notifications: true,
        darkMode: false,
        emailNotifications: true,
        privateProfile: false,
        language: 'en'
    });

    useEffect(() => {
        // Load current user
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                setCurrentUser(JSON.parse(storedUser));
                const parsedUser = JSON.parse(storedUser);
                setEditForm(prev => ({
                    ...prev,
                    name: parsedUser.name || '',
                    email: parsedUser.email || ''
                }));
                setPrivacyForm(prev => ({
                    ...prev,
                    name: parsedUser.name || ''
                }));
            } catch (error) {
                console.error('Error parsing user:', error);
            }
        }

        // Load saved settings
        const savedSettings = localStorage.getItem('userSettings');
        if (savedSettings) {
            try {
                setSettings(JSON.parse(savedSettings));
            } catch (error) {
                console.error('Error loading settings:', error);
            }
        }
    }, []);

    // Apply dark mode class to body when settings change
    useEffect(() => {
        if (settings.darkMode) {
            document.body.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
        }
    }, [settings.darkMode]);

    const handleProfilePictureChange = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file');
            return;
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert('File size must be less than 5MB');
            return;
        }

        // Ensure we have a logged-in user
        if (!currentUser || !currentUser.id) {
            alert('You must be logged in to upload a profile picture');
            return;
        }

        // Read file as data URL for preview & cropping
        const reader = new FileReader();
        reader.onload = (e) => {
            const base64String = e.target?.result;
            setPreviewImage(base64String);
            setCropModalOpen(true); // open modal for cropping/confirm
        };

        reader.onerror = (err) => {
            console.error('FileReader error:', err);
            alert('Failed to read the selected file');
        };

        try {
            reader.readAsDataURL(file);
        } catch (err) {
            console.error('Failed to start file read:', err);
            alert('Failed to process selected file');
        }
    };

    

    const handleEditFormChange = (field, value) => {
        setEditForm(prev => ({
            ...prev,
            [field]: value
        }));
        setEditError('');
        setEditSuccess('');
    };

    const handleCloseCropModal = () => {
        setCropModalOpen(false);
        setPreviewImage(null);
        // stop camera if active
        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(t => t.stop());
            cameraStreamRef.current = null;
        }
    };

    const handleCaptureFromCamera = async () => {
        // capture current frame from videoRef and set as preview
        const video = videoRef.current;
        if (!video) return;
        const width = video.videoWidth;
        const height = video.videoHeight;
        const size = Math.min(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = 512; // standard square thumbnail
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        // center-crop from video
        const sx = Math.floor((width - size) / 2);
        const sy = Math.floor((height - size) / 2);
        ctx.drawImage(video, sx, sy, size, size, 0, 0, 512, 512);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setPreviewImage(dataUrl);
        // stop camera
        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(t => t.stop());
            cameraStreamRef.current = null;
        }
    };

    const handleOpenCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
            cameraStreamRef.current = stream;
            if (videoRef.current) videoRef.current.srcObject = stream;
            setCropModalOpen(true);
        } catch (err) {
            console.error('Camera access denied or not available:', err);
            alert('Unable to access camera. Please check permissions.');
        }
    };

    // utility: convert dataURL -> Blob
    const dataURLtoBlob = (dataurl) => {
        const arr = dataurl.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
    };

    const handleCropAndUpload = async () => {
        if (!previewImage) return;
        setUploading(true);
        setUploadError('');

        try {
            // crop center square of preview and resize to 512x512 for consistency
            const img = new Image();
            img.src = previewImage;
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
            const w = img.width;
            const h = img.height;
            const size = Math.min(w, h);
            const sx = Math.floor((w - size) / 2);
            const sy = Math.floor((h - size) / 2);
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, sx, sy, size, size, 0, 0, 512, 512);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

            const url = `/api/users/${currentUser.id}/avatar`;
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};

            // Try multipart/form-data first (file upload). Some backends expect files.
            try {
                const blob = dataURLtoBlob(dataUrl);
                const fd = new FormData();
                fd.append('avatar', blob, 'avatar.jpg');

                const resp = await axios.put(url, fd, { headers: { ...headers, 'Content-Type': 'multipart/form-data' } });
                const updatedUser = resp.data.user || resp.data;
                setCurrentUser(updatedUser);
                localStorage.setItem('currentUser', JSON.stringify(updatedUser));
                setCropModalOpen(false);
                setPreviewImage(null);
                alert('Profile picture updated!');
                return;
            } catch (err1) {
                // fallback to JSON with base64 if the server expects JSON
                console.warn('Multipart upload failed, falling back to JSON base64 upload:', err1?.response?.data || err1.message);
            }

            // fallback: send base64 inside JSON body
            try {
                const resp2 = await axios.put(url, { avatar: dataUrl }, { headers });
                const updatedUser = resp2.data.user || resp2.data;
                setCurrentUser(updatedUser);
                localStorage.setItem('currentUser', JSON.stringify(updatedUser));
                setCropModalOpen(false);
                setPreviewImage(null);
                alert('Profile picture updated!');
                return;
            } catch (err2) {
                console.error('JSON base64 upload failed:', err2);
                const msg = err2?.response?.data?.error || err2?.response?.data?.message || err2.message || 'Failed to upload avatar';
                setUploadError(msg);
                alert(msg);
            }
        } catch (err) {
            console.error('Failed to crop or upload avatar:', err);
            setUploadError('Failed to process image');
            alert('Failed to upload profile picture');
        } finally {
            setUploading(false);
            // stop camera if it was on
            if (cameraStreamRef.current) {
                cameraStreamRef.current.getTracks().forEach(t => t.stop());
                cameraStreamRef.current = null;
            }
        }
    };

    const handleRemoveAvatar = async () => {
        if (!currentUser || !currentUser.id) return;
        if (!confirm('Remove your profile picture?')) return;
        try {
            const resp = await axios.delete(`/api/users/${currentUser.id}/avatar`);
            const updatedUser = resp.data.user || { ...currentUser, avatar: null };
            setCurrentUser(updatedUser);
            localStorage.setItem('currentUser', JSON.stringify(updatedUser));
            alert('Avatar removed');
        } catch (err) {
            console.error('Failed to remove avatar:', err);
            alert('Failed to remove avatar');
        }
    };

    const handlePrivacyFormChange = (field, value) => {
        setPrivacyForm(prev => ({
            ...prev,
            [field]: value
        }));
        setPrivacyError('');
        setPrivacySuccess('');
    };

    const handleSavePrivacyChanges = () => {
        setPrivacyError('');
        setPrivacySuccess('');

        // Validate inputs
        if (!privacyForm.name.trim()) {
            setPrivacyError('Name cannot be empty');
            return;
        }

        // Check if password change is requested
        if (privacyForm.newPassword || privacyForm.confirmPassword) {
            if (!privacyForm.currentPassword) {
                setPrivacyError('Enter current password to change password');
                return;
            }
            if (privacyForm.newPassword.length < 6) {
                setPrivacyError('New password must be at least 6 characters');
                return;
            }
            if (privacyForm.newPassword !== privacyForm.confirmPassword) {
                setPrivacyError('Passwords do not match');
                return;
            }
        }

        // Update user info
        const updatedUser = {
            ...currentUser,
            name: privacyForm.name
        };

        setCurrentUser(updatedUser);
        localStorage.setItem('currentUser', JSON.stringify(updatedUser));

        setPrivacySuccess('✓ Privacy settings updated successfully!');

        // Reset password fields
        setPrivacyForm(prev => ({
            ...prev,
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
        }));

        // Close modal after 2 seconds
        setTimeout(() => {
            setShowPrivacyModal(false);
            setPrivacySuccess('');
        }, 2000);
    };

    const handleSaveAccountChanges = () => {
        setEditError('');
        setEditSuccess('');

        // Validate inputs
        if (!editForm.name.trim()) {
            setEditError('Name cannot be empty');
            return;
        }

        if (!editForm.email.trim() || !editForm.email.includes('@')) {
            setEditError('Please enter a valid email');
            return;
        }

        // Check if password change is requested
        if (editForm.newPassword || editForm.confirmPassword) {
            if (!editForm.currentPassword) {
                setEditError('Enter current password to change password');
                return;
            }
            if (editForm.newPassword.length < 6) {
                setEditError('New password must be at least 6 characters');
                return;
            }
            if (editForm.newPassword !== editForm.confirmPassword) {
                setEditError('Passwords do not match');
                return;
            }
        }

        // Update user info
        const updatedUser = {
            ...currentUser,
            name: editForm.name,
            email: editForm.email
        };

        setCurrentUser(updatedUser);
        localStorage.setItem('currentUser', JSON.stringify(updatedUser));

        setEditSuccess('✓ Account updated successfully!');
        
        // Reset password fields
        setEditForm(prev => ({
            ...prev,
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
        }));

        // Close modal after 2 seconds
        setTimeout(() => {
            setShowEditModal(false);
            setEditSuccess('');
        }, 2000);
    };

    const handleSettingChange = (key, value) => {
        const updatedSettings = { ...settings, [key]: value };
        setSettings(updatedSettings);
        localStorage.setItem('userSettings', JSON.stringify(updatedSettings));
    };

    const handleLogout = () => {
        // Disconnect from socket
        if (socket && socket.disconnect) socket.disconnect();
        
        // Remove current user and token
        localStorage.removeItem('currentUser');
        localStorage.removeItem('token');
        
        // Optionally remove axios auth header
        if (axios.defaults && axios.defaults.headers && axios.defaults.headers.common) {
            delete axios.defaults.headers.common['Authorization'];
        }
        
        navigate('/login');
    };

    const handleSignInAnother = () => {
        // Disconnect from socket
        if (socket && socket.disconnect) socket.disconnect();
        
        // Clear current user and go to login so user can sign in with another account
        localStorage.removeItem('currentUser');
        localStorage.removeItem('token');
        
        if (axios.defaults && axios.defaults.headers && axios.defaults.headers.common) {
            delete axios.defaults.headers.common['Authorization'];
        }
        
        navigate('/login');
    };

    return (
        <div className="account-wrapper">
            <div className="account-header">
                <button onClick={() => navigate('/home')} className="back-button">Back</button>
                <h1>Settings and Privacy</h1>
            </div>

            <div className="account-container">
                {/* Current User Info with Profile Picture Upload */}
                {currentUser && (
                    <div className="account-user-info">
                        <div className="profile-picture-container">
                            <img 
                                src={currentUser.avatar || 'https://via.placeholder.com/160?text=Avatar'} 
                                alt={currentUser.name} 
                                className="user-avatar-large" 
                            />

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleProfilePictureChange}
                                style={{ display: 'none' }}
                            />

                            <div className="avatar-actions">
                                <button 
                                    className="upload-btn"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    title="Upload a new profile picture"
                                >
                                    📁 {uploading ? 'Uploading...' : 'Upload'}
                                </button>

                                <button
                                    className="edit-btn"
                                    onClick={() => { if (currentUser?.avatar) { setPreviewImage(currentUser.avatar); setCropModalOpen(true); } else { fileInputRef.current?.click(); } }}
                                    title="Edit / Crop current avatar"
                                    style={{color:"green"}}
                                >
                                    ✂️ Edit / Crop
                                </button>

                                <button
                                    className="camera-btn"
                                    onClick={handleOpenCamera}
                                    title="Use camera to capture avatar"
                                    style={{color:"green"}}

                                >
                                    📷 Camera
                                </button>

                                <button
                                    className="remove-btn"
                                    onClick={handleRemoveAvatar}
                                    title="Remove avatar"
                                >
                                    🗑 Remove
                                </button>
                            </div>

                            <div className="small-note">Profile avatar is shown across your account.</div>

                            {uploadError && <div className="upload-error">{uploadError}</div>}

                            {/* Crop / Camera Modal */}
                            {cropModalOpen && (
                                <div className="avatar-modal">
                                    <div className="avatar-modal-content">
                                        <h3>Adjust Profile Picture</h3>
                                        <div className="avatar-preview-area">
                                            {cameraStreamRef.current ? (
                                                <video ref={videoRef} autoPlay playsInline muted className="camera-preview" />
                                            ) : (
                                                <img src={previewImage} alt="preview" className="avatar-preview" />
                                            )}
                                        </div>

                                        <div className="avatar-controls">
                                            {cameraStreamRef.current ? (
                                                <>
                                                    <button className="btn" onClick={handleCaptureFromCamera}>Capture</button>
                                                    <button className="btn" onClick={handleCloseCropModal}>Cancel</button>
                                                </>
                                            ) : (
                                                <>
                                                    <button className="btn primary" onClick={handleCropAndUpload} disabled={uploading}>{uploading ? 'Saving...' : 'Crop & Save'}</button>
                                                    <button className="btn" onClick={() => { setPreviewImage(null); setCropModalOpen(false); }}>Cancel</button>
                                                    <button className="btn" onClick={handleOpenCamera}>Open Camera</button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="user-meta">
                            <h3>{currentUser.name}</h3>
                            <p>{currentUser.email}</p>
                        </div>
                    </div>
                )}

                {/* Account Settings */}
                <section className="account-section">
                    <h2>ACCOUNT</h2>
                    <div className="account-links">
                        <button 
                            className="setting-link" 
                            onClick={() => setShowEditModal(true)}
                        >
                            <span>Manage account</span>
                            <span className="arrow">›</span>
                        </button>
                        <button
                            className="setting-link"
                            onClick={() => setShowPrivacyModal(true)}
                        >
                            <span>Privacy</span>
                            <span className="arrow">›</span>
                        </button>
                    </div>
                </section>

                {/* Preferences */}
                <section className="account-section">
                    <h2>PREFERENCES</h2>
                    <div className="account-settings">
                        <div className="setting-item">
                            <label htmlFor="notifications">
                                <span>Push Notifications</span>
                            </label>
                            <input
                                type="checkbox"
                                id="notifications"
                                checked={settings.notifications}
                                onChange={(e) => handleSettingChange('notifications', e.target.checked)}
                            />
                        </div>

                        <div className="setting-item">
                            <label htmlFor="emailNotifications">
                                <span>Email Notifications</span>
                            </label>
                            <input
                                type="checkbox"
                                id="emailNotifications"
                                checked={settings.emailNotifications}
                                onChange={(e) => handleSettingChange('emailNotifications', e.target.checked)}
                            />
                        </div>

                        <div className="setting-item">
                            <label htmlFor="darkMode">
                                <span>Dark Mode</span>
                            </label>
                            <input
                                type="checkbox"
                                id="darkMode"
                                checked={settings.darkMode}
                                onChange={(e) => handleSettingChange('darkMode', e.target.checked)}
                            />
                        </div>

                        <div className="setting-item">
                            <label htmlFor="privateProfile">
                                <span>👤 Private Profile</span>
                            </label>
                            <input
                                type="checkbox"
                                id="privateProfile"
                                checked={settings.privateProfile}
                                onChange={(e) => handleSettingChange('privateProfile', e.target.checked)}
                            />
                        </div>

                        <div className="setting-item">
                            <label htmlFor="language">
                                <span>🌐 Language</span>
                            </label>
                            <select
                                id="language"
                                value={settings.language}
                                onChange={(e) => handleSettingChange('language', e.target.value)}
                            >
                                <option value="en">English</option>
                                <option value="es">Español</option>
                                <option value="fr">Français</option>
                                <option value="de">Deutsch</option>
                                <option value="pt">Português</option>
                            </select>
                        </div>
                    </div>
                </section>

                {/* Content & Activity */}
                <section className="account-section">
                    <h2>CONTENT & ACTIVITY</h2>
                    <div className="account-links">
                        <button className="setting-link" onClick={() => alert('🎬 Content Preferences\n\nYou can customize:\n• Recommended content types\n• Content maturity levels\n• Personalized recommendations\n\nFeature coming soon!')}>
                            <span>Content Preferences</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('Ad Settings\n\n✓ Current setting: ' + (settings.privateProfile ? 'Limited ads' : 'Personalized ads') + '\n\nControl how ads are shown to you based on your activity.')}>
                            <span>Ads</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('⏱️ Screen Time\n\nTrack and limit your app usage:\n• Daily reminders\n• Usage statistics\n• Break recommendations\n\nFeature coming soon!')}>
                            <span>Screen Time</span>
                            <span className="arrow">›</span>
                        </button>
                    </div>
                </section>

                {/* Support */}
                <section className="account-section">
                    <h2>SUPPORT</h2>
                    <div className="account-links">
                        <button className="setting-link" onClick={() => alert('🚨 Report a Problem\n\n📞 Phone: 1-800-HELP-NOW\n\nDescribe the issue:\n• What were you doing?\n• When did it happen?\n• Screenshots?\n\nYour feedback helps us improve!')}>
                            <span>Report a Problem</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('❓ Help Center\n\nFAQ Topics:\n• Getting Started\n• Account Management\n• Messaging & Calls\n• Friend Requests\n• Troubleshooting\n\nFeature coming soon!')}>
                            <span>Help Center</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('🛡️ Safety Center\n\nYour Safety:\n• Block & Report Users\n• Privacy Controls\n• Data Security\n• Safe Browsing\n\nWe take your safety seriously!')}>
                            <span>Safety Center</span>
                            <span className="arrow">›</span>
                        </button>
                    </div>
                </section>

                {/* About */}
                <section className="account-section">
                    <h2>ABOUT</h2>
                    <div className="account-links">
                        <button className="setting-link" onClick={() => alert('📋 Community Guidelines\n\nOur Rules:\n• Be respectful & kind\n• No harassment or hate speech\n• No spam or scams\n• Respect privacy\n• Report violations\n\nTogether we create a safe community!')}>
                            <span>Community Guidelines</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('⚖️ Terms of Service\n\nBy using our service, you agree to:\n\n• Respect other users and their privacy\n• Not engage in harmful or illegal activities\n• Use the platform responsibly\n• Report any violations you encounter\n\nWe reserve the right to suspend accounts that violate these terms.\n\nLast updated: January 2024')}>
                            <span>Terms of Service</span>
                            <span className="arrow">›</span>
                        </button>
                        <button className="setting-link" onClick={() => alert('🔐 Privacy Policy\n\nYour Data:\n• What we collect\n• How we use it\n• How we protect it\n• Your rights\n\nYour privacy matters to us!')}>
                            <span>Privacy Policy</span>
                            <span className="arrow">›</span>
                        </button>
                    </div>
                </section>

                {/* Action Buttons */}
                <div className="account-actions">
                    <button onClick={handleLogout} className="btn btn-logout">
                         Log Out
                    </button>
                    <button onClick={handleSignInAnother} className="btn btn-secondary">
                        Sign In to Another Account
                    </button>
                </div>
            </div>

            {/* Edit Account Modal */}
            {showEditModal && (
                <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Edit Account</h2>
                            <button className="modal-close" onClick={() => setShowEditModal(false)}>✕</button>
                        </div>

                        <div className="modal-body">
                            {editError && <div className="error-message">❌ {editError}</div>}
                            {editSuccess && <div className="success-message">{editSuccess}</div>}

                            <div className="form-group">
                                <label htmlFor="edit-name">Full Name</label>
                                <input
                                    id="edit-name"
                                    type="text"
                                    value={editForm.name}
                                    onChange={(e) => handleEditFormChange('name', e.target.value)}
                                    placeholder="Enter your name"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="edit-email">Email</label>
                                <input
                                    id="edit-email"
                                    type="email"
                                    value={editForm.email}
                                    onChange={(e) => handleEditFormChange('email', e.target.value)}
                                    placeholder="Enter your email"
                                />
                            </div>

                            <hr style={{ margin: '1.5rem 0', border: 'none', borderTop: '1px solid #e0e0e0' }} />
                            <h3 style={{ fontSize: '0.95rem', marginBottom: '1rem', color: '#667eea' }}>Change Password (Optional)</h3>

                            <div className="form-group">
                                <label htmlFor="edit-current-password">Current Password</label>
                                <input
                                    id="edit-current-password"
                                    type="password"
                                    value={editForm.currentPassword}
                                    onChange={(e) => handleEditFormChange('currentPassword', e.target.value)}
                                    placeholder="Enter current password"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="edit-new-password">New Password</label>
                                <input
                                    id="edit-new-password"
                                    type="password"
                                    value={editForm.newPassword}
                                    onChange={(e) => handleEditFormChange('newPassword', e.target.value)}
                                    placeholder="Enter new password (min 6 chars)"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="edit-confirm-password">Confirm New Password</label>
                                <input
                                    id="edit-confirm-password"
                                    type="password"
                                    value={editForm.confirmPassword}
                                    onChange={(e) => handleEditFormChange('confirmPassword', e.target.value)}
                                    placeholder="Confirm new password"
                                />
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowEditModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleSaveAccountChanges}
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Privacy Modal */}
            {showPrivacyModal && (
                <div className="modal-overlay" onClick={() => setShowPrivacyModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Privacy Settings</h2>
                            <button className="modal-close" onClick={() => setShowPrivacyModal(false)}>✕</button>
                        </div>

                        <div className="modal-body">
                            {privacyError && <div className="error-message">❌ {privacyError}</div>}
                            {privacySuccess && <div className="success-message">{privacySuccess}</div>}

                            <div className="form-group">
                                <label htmlFor="privacy-name">Display Name</label>
                                <input
                                    id="privacy-name"
                                    type="text"
                                    value={privacyForm.name}
                                    onChange={(e) => handlePrivacyFormChange('name', e.target.value)}
                                    placeholder="Enter your display name"
                                />
                            </div>

                            <hr style={{ margin: '1.5rem 0', border: 'none', borderTop: '1px solid #e0e0e0' }} />
                            <h3 style={{ fontSize: '0.95rem', marginBottom: '1rem', color: '#667eea' }}>Change Password (Optional)</h3>

                            <div className="form-group">
                                <label htmlFor="privacy-current-password">Current Password</label>
                                <input
                                    id="privacy-current-password"
                                    type="password"
                                    value={privacyForm.currentPassword}
                                    onChange={(e) => handlePrivacyFormChange('currentPassword', e.target.value)}
                                    placeholder="Enter current password"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="privacy-new-password">New Password</label>
                                <input
                                    id="privacy-new-password"
                                    type="password"
                                    value={privacyForm.newPassword}
                                    onChange={(e) => handlePrivacyFormChange('newPassword', e.target.value)}
                                    placeholder="Enter new password (min 6 chars)"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="privacy-confirm-password">Confirm New Password</label>
                                <input
                                    id="privacy-confirm-password"
                                    type="password"
                                    value={privacyForm.confirmPassword}
                                    onChange={(e) => handlePrivacyFormChange('confirmPassword', e.target.value)}
                                    placeholder="Confirm new password"
                                />
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowPrivacyModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleSavePrivacyChanges}
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Account;