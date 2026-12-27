import React, { useState } from 'react';
import { X } from 'lucide-react';
import { EXNESS_ACCOUNT_LIST, getExnessRule } from '../utils/exness';

export default function AccountModal({
    account,
    mode = 'edit', // 'edit' | 'create'
    onClose,
    onSave,
    onSeedDemo,
    onWipeTrades,
}) {
    const [form, setForm] = useState(() => {
        if (mode === 'create' || !account) {
            return {
                name: 'Exness Standard',
                broker: 'Exness',
                account_type: 'STANDARD',
                currency: 'USD',
                initial_balance: '1000',
                default_commission_per_lot: '0',
                risk_target_percent: '1',
                max_daily_losses: '3',
                max_daily_loss_percent: '3',
                max_daily_loss_amount: '',
            };
        }
        const rule = getExnessRule(account.account_type);
        return {
            name: account.name || rule.label,
            broker: account.broker || 'Exness',
            account_type: rule.code,
            currency: account.currency || rule.defaultCurrency,
            initial_balance: String(account.initial_balance ?? 1000),
            default_commission_per_lot: String(account.default_commission_per_lot ?? rule.defaultCommissionPerLot),
            risk_target_percent: String(account.risk_target_percent ?? 1),
            max_daily_losses: String(account.max_daily_losses ?? 3),
            max_daily_loss_percent: String(account.max_daily_loss_percent ?? 3),
            max_daily_loss_amount: account.max_daily_loss_amount ? String(account.max_daily_loss_amount) : '',
        };
    });

    const [saving, setSaving] = useState(false);
    const activeRule = getExnessRule(form.account_type);

    const handleAccountTypeChange = (nextType) => {
        const rule = getExnessRule(nextType);
        setForm((prev) => ({
            ...prev,
            account_type: rule.code,
            currency: rule.defaultCurrency,
            default_commission_per_lot: String(rule.defaultCommissionPerLot),
            name: mode === 'create' ? rule.label : prev.name,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await onSave({
                name: form.name.trim(),
                broker: form.broker.trim() || 'Exness',
                account_type: form.account_type,
                currency: form.account_type === 'STANDARD_CENT' ? form.currency : 'USD',
                initial_balance: Number(form.initial_balance),
                default_commission_per_lot: Number(form.default_commission_per_lot) || 0,
                risk_target_percent: Number(form.risk_target_percent) || 1,
                max_daily_losses: Math.max(1, Number(form.max_daily_losses) || 3),
                max_daily_loss_percent: Math.max(0.1, Number(form.max_daily_loss_percent) || 3),
                max_daily_loss_amount: form.max_daily_loss_amount !== '' && Number(form.max_daily_loss_amount) > 0
                    ? Number(form.max_daily_loss_amount)
                    : null,
            }, mode === 'edit' ? account.id : null);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal modal-sm" role="dialog" aria-modal="true">
                <div className="modal-header">
                    <div>
                        <h2>{mode === 'create' ? 'Buat Portofolio Exness Baru' : 'Pengaturan Akun Exness'}</h2>
                        <p className="modal-sub">Pilih tipe akun resmi Exness agar ukuran kontrak, pip, dan komisi otomatis sesuai.</p>
                    </div>
                    <button className="icon-btn" type="button" onClick={onClose} aria-label="Tutup">
                        <X size={18} />
                    </button>
                </div>

                <form className="modal-body" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Tipe Akun Exness</label>
                        <select
                            value={form.account_type}
                            onChange={(e) => handleAccountTypeChange(e.target.value)}
                        >
                            {EXNESS_ACCOUNT_LIST.map((t) => (
                                <option key={t.code} value={t.code}>
                                    {t.label} ({t.suffix ? `Suffix ${t.suffix}` : t.shortLabel})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="exness-spec-card mt-12">
                        <div className="exness-spec-title">{activeRule.label} · {activeRule.minDeposit}</div>
                        <div className="exness-spec-line">{activeRule.spreadInfo}</div>
                        <div className="exness-spec-line">{activeRule.contractInfo}</div>
                    </div>

                    <div className="form-row-2 mt-12">
                        <div className="form-group">
                            <label>Nama Portofolio</label>
                            <input
                                type="text"
                                required
                                placeholder="Contoh: Exness Standard XAUUSD"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div className="form-group">
                            <label>Broker</label>
                            <input
                                type="text"
                                value={form.broker}
                                onChange={(e) => setForm({ ...form, broker: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="form-row-2 mt-12">
                        <div className="form-group">
                            <label>
                                Modal Awal ({form.account_type === 'STANDARD_CENT' ? form.currency : 'USD'})
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="1"
                                required
                                value={form.initial_balance}
                                onChange={(e) => setForm({ ...form, initial_balance: e.target.value })}
                            />
                        </div>

                        {form.account_type === 'STANDARD_CENT' ? (
                            <div className="form-group">
                                <label>Satuan Saldo Cent</label>
                                <select
                                    value={form.currency}
                                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                                >
                                    <option value="USC">USC — US Cents ($100 = 10,000 USC)</option>
                                    <option value="USD">USD — Dolar ($100 = $100.00)</option>
                                </select>
                            </div>
                        ) : (
                            <div className="form-group">
                                <label>Komisi / Lot Round-Turn ($)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={form.default_commission_per_lot}
                                    onChange={(e) => setForm({ ...form, default_commission_per_lot: e.target.value })}
                                />
                            </div>
                        )}
                    </div>

                    {/* Daily Risk Guard / Anti Over-Trade Limits */}
                    <div className="risk-settings-box mt-12">
                        <div className="risk-settings-title">Batas Risiko Harian (Alert Over-Trade)</div>
                        <div className="form-row-3">
                            <div className="form-group">
                                <label>Maks. SL / Hari</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="50"
                                    required
                                    value={form.max_daily_losses}
                                    onChange={(e) => setForm({ ...form, max_daily_losses: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Batas Minus (%)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    max="100"
                                    required
                                    value={form.max_daily_loss_percent}
                                    onChange={(e) => setForm({ ...form, max_daily_loss_percent: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Nominal ({form.currency}) <span className="opt">(Ops.)</span></label>
                                <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    placeholder="Auto %"
                                    value={form.max_daily_loss_amount}
                                    onChange={(e) => setForm({ ...form, max_daily_loss_amount: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="text-muted" style={{ fontSize: 11, marginTop: 6 }}>
                            Alert <strong>OVER-TRADE</strong> otomatis muncul jika SL harian mencapai batas di atas atau minus saldo melewati{' '}
                            {form.max_daily_loss_amount
                                ? `-${form.currency === 'USC' ? `${form.max_daily_loss_amount} USC` : `$${form.max_daily_loss_amount}`}`
                                : `-${form.max_daily_loss_percent}% dari equity awal hari`}.
                        </div>
                    </div>

                    {mode === 'edit' && account && (
                        <div className="danger-zone">
                            <div className="danger-zone-title">Manajemen Data Cepat (MySQL)</div>
                            <div className="danger-zone-btns">
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSeedDemo(account.id)}>
                                    Muat Data Contoh Exness
                                </button>
                                <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => onWipeTrades(account.id)}>
                                    Hapus Semua Trade Akun Ini
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="modal-actions mt-16">
                        <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Menyimpan...' : mode === 'create' ? 'Buat Portofolio' : 'Simpan Pengaturan'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
