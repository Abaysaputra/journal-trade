import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { api } from '../services/api';

export default function ProfileModal({ user, onClose, onUpdated }) {
    const [form, setForm] = useState({
        name: user?.name || '',
        username: user?.username || '',
        email: user?.email || '',
        current_password: '',
        new_password: '',
        new_password_confirmation: '',
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (form.new_password && form.new_password !== form.new_password_confirmation) {
            setError('Konfirmasi password baru tidak cocok.');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                username: form.username.trim(),
                email: form.email.trim(),
            };
            if (form.new_password) {
                payload.current_password = form.current_password;
                payload.new_password = form.new_password;
                payload.new_password_confirmation = form.new_password_confirmation;
            }
            const res = await api.updateProfile(payload);
            onUpdated(res.user, res.message);
        } catch (err) {
            setError(err?.response?.data?.message || 'Gagal memperbarui profil.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal modal-sm" role="dialog" aria-modal="true">
                <div className="modal-header">
                    <div>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <KeyRound size={17} />
                            Profil &amp; Ganti Password
                        </h2>
                        <p className="modal-sub">Ubah username, email, atau password login Anda sebelum hosting online.</p>
                    </div>
                    <button className="icon-btn" type="button" onClick={onClose} aria-label="Tutup">
                        <X size={18} />
                    </button>
                </div>

                <form className="modal-body" onSubmit={handleSubmit}>
                    {error && (
                        <div className="overtrade-inline-alert" style={{ marginBottom: 12 }}>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="form-group">
                        <label>Nama Tampilan</label>
                        <input
                            type="text"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                    </div>

                    <div className="form-row-2 mt-12">
                        <div className="form-group">
                            <label>Username Login</label>
                            <input
                                type="text"
                                required
                                value={form.username}
                                onChange={(e) => setForm({ ...form, username: e.target.value })}
                            />
                        </div>
                        <div className="form-group">
                            <label>Email</label>
                            <input
                                type="email"
                                required
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="risk-settings-box mt-12">
                        <div className="risk-settings-title">Ganti Password <span className="opt">(Kosongkan jika tidak diubah)</span></div>
                        <div className="form-group">
                            <label>Password Saat Ini</label>
                            <input
                                type="password"
                                autoComplete="current-password"
                                value={form.current_password}
                                onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                            />
                        </div>
                        <div className="form-row-2 mt-6">
                            <div className="form-group">
                                <label>Password Baru</label>
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Min. 6 karakter"
                                    value={form.new_password}
                                    onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Ulangi Password Baru</label>
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    value={form.new_password_confirmation}
                                    onChange={(e) => setForm({ ...form, new_password_confirmation: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="modal-actions mt-16">
                        <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
