import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';

export default function AdminLoginPage() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const response = await authApi.login({ email, password });
            const { token, email: ownerEmail } = response.data;
            if (!token) throw new Error('Login response did not contain a token.');
            localStorage.setItem('cafeqr_owner_token', token);
            localStorage.setItem('cafeqr_owner_email', ownerEmail || email);
            navigate('/admin', { replace: true });
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Login failed. Check your email and password.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="login-page">
            <form className="login-card" onSubmit={handleSubmit}>
                <p className="eyebrow">CAFEQR OWNER ACCESS</p>
                <h1>Welcome back</h1>
                <p>Sign in to manage your cafe.</p>
                {error && <p className="message error-msg">{error}</p>}
                <label>Email address</label>
                <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
                <label>Password</label>
                <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
                <button className="login-submit" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
                <a href="/">Back to customer menu</a>
            </form>
        </main>
    );
}
