import { useState } from 'react'; // Import useState to manage form data
import { useNavigate } from 'react-router-dom';
import axios from 'axios'

function Register() {
    const navigate = useNavigate();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');



    // --- FIX 3: Create a function to handle form submission ---
    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await axios.post('/api/register', { name, email, password });
            const returnedUser = res.data?.user || res.data;
            const token = res.data?.token;
            if (token) {
                localStorage.setItem('token', token);
                axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            }
            if (returnedUser) {
                localStorage.setItem('currentUser', JSON.stringify(returnedUser));
            }
            navigate('/home');
        } catch (err) {
            console.error('Registration failed:', err);
            // network errors (no response) are common on mobile if the API host is unreachable
            // if (!err?.response) {
            //     const api = getApiBase();
            //     setError(`Network error: could not reach API at ${api}.`);
            //     setShowNetworkTip(true);
            // } else {
            //     const msg = err?.response?.data?.message || err?.response?.data?.error || err.message || 'Registration failed';
            //     setError(msg);
            //     setShowNetworkTip(false);
            // }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-container">
            <div className="card form-card">
                <h2>Create account</h2>
             
                {/* --- FIX 4: Connect the handleSubmit function to the form --- */}
                <form className="form" onSubmit={handleSubmit}>
                    
                    <label className="field">
                        <span className="label">Full name</span>
                        <input 
                            name="name" 
                            className="input" 
                            required 
                            value={name} // Bind value to state
                            onChange={(e) => setName(e.target.value)} // Update state on change
                        />
                    </label>

                    <label className="field">
                        <span className="label">Email</span>
                        <input 
                            name="email" 
                            type="email" // Added type="email" for validation
                            className="input" 
                            required 
                            value={email} // Bind value to state
                            onChange={(e) => setEmail(e.target.value)} // Update state on change
                        />
                    </label>

                    <label className="field">
                        <span className="label">Password</span>
                        <input 
                            name="password" 
                            type="password" // Added type="password"
                            className="input" 
                            required 
                            value={password} // Bind value to state
                            onChange={(e) => setPassword(e.target.value)} // Update state on change
                        />
                    </label>

                    <div className="actions">
                        {error && <div className="error-msg" style={{ color: 'red', marginBottom: 8 }}>{error}</div>}
                        <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Registering...' : 'Register'}</button>
                        
                        {/* Small network settings control for mobile/dev testing */}
                        {/* <button type="button" className="btn link" onClick={openNetworkSettings} style={{ marginLeft: 8 }}> */}
                            {/* Network settings~ */}
                        {/* </button> */}

                        {/* --- FIX 5: Use the correct path (lowercase 'l') --- */}
                        <button type="button" className="btn link" onClick={() => navigate('/login')}>
                            Already have an account
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default Register;