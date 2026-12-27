import React from 'react';
import { AlertOctagon, AlertTriangle, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { fmtMoney } from '../utils/forex';

export default function RiskGuardBanner({ riskGuard, currency = 'USD', onOpenSettings }) {
    if (!riskGuard) return null;

    const {
        status,
        daily_losses,
        max_daily_losses,
        daily_loss_amount,
        daily_loss_percent,
        effective_max_loss_amount,
        max_daily_loss_percent,
        max_daily_loss_amount,
        remaining_loss_budget,
        loss_budget_used_percent,
        reasons = [],
    } = riskGuard;

    const slPct = max_daily_losses > 0 ? Math.min(100, Math.round((daily_losses / max_daily_losses) * 100)) : 0;
    const ddPct = Math.min(100, Math.round(loss_budget_used_percent || 0));

    if (status === 'SAFE') {
        return (
            <div className="risk-strip risk-safe">
                <div className="risk-strip-left">
                    <ShieldCheck size={16} className="text-pos" />
                    <span className="risk-strip-title">Batas Risiko Harian Aman</span>
                    <span className="risk-divider">·</span>
                    <span className="mono">SL Hari Ini: <strong>{daily_losses}/{max_daily_losses}</strong></span>
                    <span className="risk-divider">·</span>
                    <span className="mono">
                        Minus Harian:{' '}
                        <strong>
                            {daily_loss_amount > 0 ? `-${fmtMoney(daily_loss_amount, currency)}` : fmtMoney(0, currency)}
                        </strong>{' '}
                        / maks -{fmtMoney(effective_max_loss_amount, currency)}
                        {max_daily_loss_amount === null ? ` (${max_daily_loss_percent}%)` : ''}
                    </span>
                </div>
                <button type="button" className="btn-link" onClick={onOpenSettings}>
                    Atur Batas Risiko
                </button>
            </div>
        );
    }

    const isOver = status === 'OVERTRADE';

    return (
        <div className={`risk-alert-card ${isOver ? 'overtrade' : 'warning'}`} role="alert">
            <div className="risk-alert-top">
                <div className="risk-alert-heading">
                    <div className="risk-alert-icon">
                        {isOver ? <AlertOctagon size={20} /> : <AlertTriangle size={20} />}
                    </div>
                    <div>
                        <div className="risk-alert-title">
                            {isOver
                                ? 'ALERT OVER-TRADE — Batas Risiko Harian Sudah Tercapai!'
                                : 'PERINGATAN RISIKO — Mendekati Batas Maksimum Harian'}
                        </div>
                        <div className="risk-alert-sub">
                            {isOver
                                ? 'Disarankan BERHENTI TRADING hari ini untuk melindungi equity akun Anda.'
                                : `Sisa ruang minus saldo hari ini tinggal ${fmtMoney(remaining_loss_budget, currency)}. Jaga disiplin lot & SL!`}
                        </div>
                    </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
                    <SlidersHorizontal size={13} />
                    Atur Batas
                </button>
            </div>

            {reasons.length > 0 && (
                <ul className="risk-reasons">
                    {reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
            )}

            <div className="risk-meters">
                <div className="risk-meter-item">
                    <div className="risk-meter-labels">
                        <span>Batas Frekuensi SL Harian</span>
                        <strong className="mono">{daily_losses} / {max_daily_losses}x SL</strong>
                    </div>
                    <div className="risk-bar-bg">
                        <div
                            className={`risk-bar-fill ${daily_losses >= max_daily_losses ? 'danger' : 'warn'}`}
                            style={{ width: `${slPct}%` }}
                        />
                    </div>
                </div>

                <div className="risk-meter-item">
                    <div className="risk-meter-labels">
                        <span>Batas Minus Equity Harian</span>
                        <strong className="mono">
                            -{fmtMoney(daily_loss_amount, currency)} (-{daily_loss_percent}%) / maks -{fmtMoney(effective_max_loss_amount, currency)}
                        </strong>
                    </div>
                    <div className="risk-bar-bg">
                        <div
                            className={`risk-bar-fill ${loss_budget_used_percent >= 100 ? 'danger' : 'warn'}`}
                            style={{ width: `${ddPct}%` }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
