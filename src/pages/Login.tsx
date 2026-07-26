import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { authStore } from '@/legacy/store/authStore';

export function Login() {
  const { login, isAuthenticated } = authStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Si ya estamos autenticados, redirigir a la pantalla de Inicio
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);
  
  // Fake login bypass for development if backend isn't ready
  const handleFakeLogin = () => {
    authStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'test@example.com',
        role: 'owner',
        organizationId: '11111111-1111-1111-1111-111111111111',
        fullName: 'Dev Bypass Owner',
      },
      token: 'fake-jwt-token'
    });
    // The useEffect will trigger the redirect
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch (err: any) {
      setError('Login failed. Try the bypass button above for development.');
    }
  };

  return (
    <div className="login-page">
      <div className="card" style={{ maxWidth: '400px', margin: '100px auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2>Login to AMS</h2>
        <button type="button" onClick={handleFakeLogin} className="btn-primary" style={{ backgroundColor: '#10b981' }}>Dev Bypass Login (Mock)</button>
        <hr />
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%', padding: '0.5rem' }} />
          </div>
          <div>
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: '0.5rem' }} />
          </div>
          {error && <div className="text-danger">{error}</div>}
          <button type="submit" className="btn-primary">Login via API</button>
        </form>
      </div>
    </div>
  );
}
