import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, Moon, Sun, User } from 'lucide-react';
import { api } from '../services/api';

export default function LoginView({ theme, onToggleTheme, onLoginSuccess }) {
    const [login, setLogin] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(true);
    const [showPass, setShowPass] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const res = await api.login({ login: login.trim(), password, remember });
            onLoginSuccess(res.user);
        } catch (err) {
            setError(err?.response?.data?.message || 'Gagal login. Periksa username/email dan password Anda.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="auth-page">
            <button
                type="button"
                className="icon-btn auth-theme-btn"
                title="Ganti Tema Gelap / Terang"
                onClick={onToggleTheme}
            >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <div className="auth-card">
                <div className="auth-brand">
                    <div className="brand-mark auth-brand-mark">
                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 48 48">
                            <path d="M0 0h48v48H0z" fill="none" />
                            <rect width="33.47" height="33.47" x="9.03" y="5.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" rx="6.171" ry="6.171" />
                            <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M38.55 38.547A6.15 6.15 0 0 1 32.8 42.5H11.673A6.17 6.17 0 0 1 5.5 36.326V15.2c0-2.63 1.64-4.865 3.953-5.75m27.376-3.93v13.213l-4.226-3.948l-4.225 3.948V5.5" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="auth-title">AbayFx Journal</h1>
                        <p className="auth-subtitle">Masuk untuk mengelola portofolio Forex, Gold, USTEC &amp; BTC Anda</p>
                    </div>
                </div>

                {error && (
                    <div className="overtrade-inline-alert" role="alert" style={{ marginBottom: 14 }}>
                        <span>{error}</span>
                    </div>
                )}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="loginInput">Username atau Email</label>
                        <div className="input-with-icon">
                            <User size={15} className="input-icon" />
                            <input
                                id="loginInput"
                                type="text"
                                autoComplete="username"
                                required
                                autoFocus
                                placeholder="abayfx"
                                value={login}
                                onChange={(e) => setLogin(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="passwordInput">Password</label>
                        <div className="input-with-icon">
                            <Lock size={15} className="input-icon" />
                            <input
                                id="passwordInput"
                                type={showPass ? 'text' : 'password'}
                                autoComplete="current-password"
                                required
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            <button
                                type="button"
                                className="pass-eye-btn"
                                onClick={() => setShowPass((s) => !s)}
                                aria-label="Tampilkan / Sembunyikan Password"
                            >
                                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                    </div>

                    <label className="checkbox-label">
                        <input
                            type="checkbox"
                            checked={remember}
                            onChange={(e) => setRemember(e.target.checked)}
                        />
                        <span>Ingat sesi login saya di perangkat ini</span>
                    </label>

                    <button type="submit" className="btn btn-primary auth-submit-btn" disabled={submitting}>
                        <LogIn size={16} />
                        <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
                    </button>
                </form>

                <div className="auth-footer">
                    Dilindungi sesi terenkripsi Laravel · Anda dapat mengubah password setelah masuk.
                </div>
            </div>
        </div>
    );
}
