import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';

const Login = () => {
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loginMethod, setLoginMethod] = useState('password'); // 'password' or 'otp'
  const [selectedRole, setSelectedRole] = useState('user');
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [alert, setAlert] = useState({ message: '', type: '' });
  const navigate = useNavigate();

  useEffect(() => {
    // Automatically redirect if the user is already logged in
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/user');
    }
  }, [navigate]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });
    try {
      const data = await fetchAPI('/auth/send-otp', 'POST', { mobileNumber });
      setOtpSent(true);
      if (data.otp) {
        setAlert({ message: `OTP sent successfully! (Test OTP: ${data.otp})`, type: 'alert-success' });
        setOtp(data.otp); // Auto-fill for testing convenience
      } else {
        setAlert({ message: 'OTP sent successfully!', type: 'alert-success' });
      }
    } catch (err) {
      setAlert({ message: err.message, type: 'alert-error' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });

    try {
      if (loginMethod === 'otp') {
        // Verify OTP
        const data = await fetchAPI('/auth/verify-otp', 'POST', { mobileNumber, otp });
        
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        navigate(data.user.role === 'admin' ? '/admin' : '/user');
      } else {
        if (isLoginMode) {
          // Try to log the user in
          const data = await fetchAPI('/auth/login', 'POST', { username, password });

          // Ensure they logged into the correct portal (Admin vs User)
          if (data.user.role !== selectedRole) {
            throw new Error(`Invalid credentials for ${selectedRole === 'admin' ? 'Admin' : 'User'} portal.`);
          }

          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));

          navigate(data.user.role === 'admin' ? '/admin' : '/user');
        } else {
          // Register a new account with the chosen role
          await fetchAPI('/auth/register', 'POST', { username, password, role: selectedRole, mobileNumber });

          setAlert({ message: 'Registration successful. Please login.', type: 'alert-success' });
          setIsLoginMode(true);
          setUsername('');
          setPassword('');
          setMobileNumber('');
        }
      }
    } catch (err) {
      setAlert({ message: err.message, type: 'alert-error' });
    }
  };

  const renderPasswordForm = () => (
    <form onSubmit={handleSubmit}>
      <div className="form-group">
        <label>Username</label>
        <input
          type="text"
          placeholder="Enter your username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Password</label>
        <input
          type="password"
          placeholder={isLoginMode ? "••••••••" : "Create a strong password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      {!isLoginMode && (
        <div className="form-group">
          <label>Mobile Number (Optional)</label>
          <input
            type="text"
            placeholder="Enter mobile number for OTP login"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
          />
        </div>
      )}

      {isLoginMode && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontSize: '13px', color: '#64748B' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 'normal' }}>
            <input type="checkbox" style={{ width: 'auto' }} /> Remember me
          </label>
          <span style={{ color: '#4328E8', cursor: 'pointer' }}>Forgot Password?</span>
        </div>
      )}

      <button type="submit" className="btn btn-primary">
        {isLoginMode ? 'Login' : 'Register'}
      </button>
    </form>
  );

  const renderOtpForm = () => (
    <form onSubmit={otpSent ? handleSubmit : handleSendOtp}>
      {!otpSent ? (
        <>
          <div className="form-group">
            <label>Mobile Number</label>
            <input
              type="text"
              placeholder="Enter mobile number"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Send OTP
          </button>
        </>
      ) : (
        <>
          <div className="form-group">
            <label>Enter OTP</label>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginBottom: '10px' }}>
            Verify & Login
          </button>
          <button 
            type="button" 
            className="btn btn-secondary"
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: 'transparent', cursor: 'pointer' }}
            onClick={() => setOtpSent(false)}
          >
            Change Number
          </button>
        </>
      )}
    </form>
  );

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-logo">
          <div className="auth-logo-icon">💬</div>
          Broadcast
        </div>
        <p className="auth-subtitle">One-way Communication</p>
      </div>

      <div className="auth-right">
        <div className="auth-form-container">
          <h2>{isLoginMode ? 'Welcome Back! 👋' : 'Create Account'}</h2>
          <p className="subtitle">
            {isLoginMode ? 'Login to your account' : 'Register to get started'}
          </p>

          {alert.message && (
            <div className={`alert ${alert.type}`}>
              {alert.message}
            </div>
          )}

          <div className="form-group" style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
            <div
              onClick={() => setSelectedRole('user')}
              style={{ flex: 1, padding: '10px', textAlign: 'center', border: `2px solid ${selectedRole === 'user' ? '#4328E8' : '#E2E8F0'}`, borderRadius: '8px', cursor: 'pointer', fontWeight: selectedRole === 'user' ? 'bold' : 'normal', color: selectedRole === 'user' ? '#4328E8' : '#64748B' }}
            >
              👤 User Portal
            </div>
            <div
              onClick={() => setSelectedRole('admin')}
              style={{ flex: 1, padding: '10px', textAlign: 'center', border: `2px solid ${selectedRole === 'admin' ? '#4328E8' : '#E2E8F0'}`, borderRadius: '8px', cursor: 'pointer', fontWeight: selectedRole === 'admin' ? 'bold' : 'normal', color: selectedRole === 'admin' ? '#4328E8' : '#64748B' }}
            >
              👑 Admin Portal
            </div>
          </div>

          {isLoginMode && (
            <div className="form-group" style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <div
                onClick={() => { setLoginMethod('password'); setOtpSent(false); }}
                style={{ flex: 1, padding: '8px', textAlign: 'center', borderBottom: `2px solid ${loginMethod === 'password' ? '#4328E8' : 'transparent'}`, cursor: 'pointer', fontWeight: loginMethod === 'password' ? 'bold' : 'normal', color: loginMethod === 'password' ? '#4328E8' : '#64748B' }}
              >
                Password Login
              </div>
              <div
                onClick={() => setLoginMethod('otp')}
                style={{ flex: 1, padding: '8px', textAlign: 'center', borderBottom: `2px solid ${loginMethod === 'otp' ? '#4328E8' : 'transparent'}`, cursor: 'pointer', fontWeight: loginMethod === 'otp' ? 'bold' : 'normal', color: loginMethod === 'otp' ? '#4328E8' : '#64748B' }}
              >
                Mobile OTP Login
              </div>
            </div>
          )}

          {loginMethod === 'password' || !isLoginMode ? renderPasswordForm() : renderOtpForm()}

          {loginMethod === 'password' && (
            <div className="auth-links">
              {isLoginMode ? "Don't have an account? " : "Already have an account? "}
              <span onClick={() => setIsLoginMode(!isLoginMode)}>
                {isLoginMode ? 'Register' : 'Login'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
