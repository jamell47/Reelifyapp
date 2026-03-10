// import { useState } from 'react'; // Import useState to manage form data
// import { useNavigate } from 'react-router-dom';
// import axios, { getApiBase, setApiBaseOverride } from './api';
// import { reconnectSocket } from './socket';

// function Register() {
//     const navigate = useNavigate();

//     const [name, setName] = useState('');
//     const [email, setEmail] = useState('');
//     const [password, setPassword] = useState('');
//     const [loading, setLoading] = useState(false);
//     const [error, setError] = useState('');
//     const [showNetworkTip, setShowNetworkTip] = useState(false);
//     const [apiStatus, setApiStatus] = useState(null);
//     const [checkingApi, setCheckingApi] = useState(false);

//     const openNetworkSettings = () => {
//         const current = getApiBase();
//         const input = window.prompt('API base (e.g. http://192.168.43.139:3002)', current);
//         if (input !== null) {
//             setApiBaseOverride(input.trim());
//             // Immediately reconnect socket to the new API base
//             try { reconnectSocket(); } catch (e) { /* ignore */ }
//             setShowNetworkTip(false);
//             // Inform the user
//             setError(`API base set to ${getApiBase()}. Try registering again.`);
//         }
//     };

//     const checkApi = async () => {
//         const base = getApiBase();
//         setApiStatus(null);
//         setCheckingApi(true);
//         try {
//             const res = await fetch(`${base}/health`, { cache: 'no-store' });
//             if (res.ok) {
//                 const data = await res.json();
//                 setApiStatus({ ok: true, data });
//                 setError('');
//                 setShowNetworkTip(false);
//             } else {
//                 setApiStatus({ ok: false, status: res.status });
//                 setError(`API check failed: ${res.status}`);
//                 setShowNetworkTip(true);
//             }
//         } catch (err) {
//             setApiStatus({ ok: false, error: err.message });
//             setError(`Network error: could not reach API at ${base}.`);
//             setShowNetworkTip(true);
//         } finally {
//             setCheckingApi(false);
//         }
//     };

//     const resetApiOverride = () => {
//         setApiBaseOverride(null);
//         setError(`API reset to ${getApiBase()}.`);
//         try { reconnectSocket(); } catch (e) { /* ignore */ }
//         setApiStatus(null);
//         setShowNetworkTip(false);
//     };

//     // --- FIX 3: Create a function to handle form submission ---
//     const handleSubmit = async (event) => {
//         event.preventDefault();
//         setLoading(true);
//         setError('');
//         try {
//             const res = await axios.post('/api/register', { name, email, password });
//             const returnedUser = res.data?.user || res.data;
//             const token = res.data?.token;
//             if (token) {
//                 localStorage.setItem('token', token);
//                 axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
//             }
//             if (returnedUser) {
//                 localStorage.setItem('currentUser', JSON.stringify(returnedUser));
//             }
//             navigate('/message');
//         } catch (err) {
//             console.error('Registration failed:', err);
//             // network errors (no response) are common on mobile if the API host is unreachable
//             if (!err?.response) {
//                 const api = getApiBase();
//                 setError(`Network error: could not reach API at ${api}.`);
//                 setShowNetworkTip(true);
//             } else {
//                 const msg = err?.response?.data?.message || err?.response?.data?.error || err.message || 'Registration failed';
//                 setError(msg);
//                 setShowNetworkTip(false);
//             }
//         } finally {
//             setLoading(false);
//         }
//     };

//     return (
//         <div className="page-container">
//             <div className="card form-card">
//                 <h2>Create account</h2>
//                 <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
//                     API: {getApiBase()}
//                     <button type="button" className="btn check" onClick={checkApi} style={{ marginLeft: 8 }} disabled={checkingApi}>{checkingApi ? 'Checking...' : 'Check API'}</button>
//                     <button type="button" className="btn link" onClick={resetApiOverride} style={{ marginLeft: 8 }}>Reset</button>
//                     {apiStatus && apiStatus.ok && <span style={{ color: 'green', marginLeft: 8 }}>OK</span>}
//                     {apiStatus && apiStatus.ok === false && <span style={{ color: 'red', marginLeft: 8 }}>Failed</span>}
//                 </div>
//                 {apiStatus && apiStatus.ok === false && (
//                     <div style={{ fontSize: 12, color: '#a00', marginTop: 8 }}>
//                         <div><strong>Details:</strong> {apiStatus.error || apiStatus.status || 'Unknown error'}</div>
//                         <div style={{ marginTop: 6 }}>
//                             Try these fixes:
//                             <ul style={{ marginTop: 6 }}>
//                                 <li>Verify your phone is on the same Wi‑Fi as the dev machine.</li>
//                                 <li>Open <code>{getApiBase()}/health</code> in the phone browser to confirm reachability.</li>
//                                 <li>If using Android with USB: run <code>adb reverse tcp:3002 tcp:3002</code> on your dev machine and set API base to <code>http://localhost:3002</code>.</li>
//                                 <li>If it still fails, ensure your Windows firewall allows incoming connections on port 3002.</li>
//                             </ul>
//                         </div>
//                     </div>
//                 )} 
                
//                 {/* --- FIX 4: Connect the handleSubmit function to the form --- */}
//                 <form className="form" onSubmit={handleSubmit}>
                    
//                     <label className="field">
//                         <span className="label">Full name</span>
//                         <input 
//                             name="name" 
//                             className="input" 
//                             required 
//                             value={name} // Bind value to state
//                             onChange={(e) => setName(e.target.value)} // Update state on change
//                         />
//                     </label>

//                     <label className="field">
//                         <span className="label">Email</span>
//                         <input 
//                             name="email" 
//                             type="email" // Added type="email" for validation
//                             className="input" 
//                             required 
//                             value={email} // Bind value to state
//                             onChange={(e) => setEmail(e.target.value)} // Update state on change
//                         />
//                     </label>

//                     <label className="field">
//                         <span className="label">Password</span>
//                         <input 
//                             name="password" 
//                             type="password" // Added type="password"
//                             className="input" 
//                             required 
//                             value={password} // Bind value to state
//                             onChange={(e) => setPassword(e.target.value)} // Update state on change
//                         />
//                     </label>

//                     <div className="actions">
//                         {error && <div className="error-msg" style={{ color: 'red', marginBottom: 8 }}>{error}</div>}
//                         <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Registering...' : 'Register'}</button>
                        
//                         {/* Small network settings control for mobile/dev testing */}
//                         <button type="button" className="btn link" onClick={openNetworkSettings} style={{ marginLeft: 8 }}>
//                             Network settings
//                         </button>

//                         {/* --- FIX 5: Use the correct path (lowercase 'l') --- */}
//                         <button type="button" className="btn link" onClick={() => navigate('/login')}>
//                             Already have an account
//                         </button>
//                     </div>
//                 </form>
//             </div>
//         </div>
//     );
// }

// export default Register;