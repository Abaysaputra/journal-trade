import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { EquityCurveChart, DailyPnlBarChart } from './Charts';
import { fmtMoney, fmtPct } from '../utils/forex';
import { formatExnessSymbol, getInstrumentBadge } from '../utils/exness';

export default function DashboardView({ data, loading, theme, currency = 'USD', accountType = 'STANDARD', onJump, onViewTrade }) {
    const fmt = (v, showSign = false) => fmtMoney(v, currency, showSign);
    const [chartMode, setChartMode] = useState('equity');

    const kpis = data?.kpis || {
        initial_balance: 10000,
        current_equity: 10000,
        high_water_mark: 10000,
        net_pnl: 0,
        gross_pnl: 0,
        total_commission: 0,
        total_swap: 0,
        total_pips: 0,
        roi_percent: 0,
        total_trades: 0,
        wins: 0,
        losses: 0,
        win_rate: 0,
        avg_win: 0,
        avg_loss: 0,
        payoff_ratio: 0,
        profit_factor: 0,
        expectancy: 0,
        avg_r: null,
        max_drawdown_dollar: 0,
        max_drawdown_percent: 0,
        streak_type: null,
        streak_count: 0,
    };

    const decided = kpis.wins + kpis.losses;
    const winBarPct = decided > 0 ? (kpis.wins / decided) * 100 : 0;
    const lossBarPct = decided > 0 ? (kpis.losses / decided) * 100 : 0;
    const netFees = -Number(kpis.total_commission || 0) + Number(kpis.total_swap || 0);
    const byInstrument = data?.by_instrument || [];
    const maxInstAbs = Math.max(...byInstrument.map((i) => Math.abs(i.net_pnl)), 1);
    const recentTrades = data?.recent_trades || [];

    return (
        <div style={{ opacity: loading ? 0.7 : 1, transition: 'opacity 0.15s ease' }}>
            {/* KPI Metrics Row */}
            <div className="kpi-grid">
                <div className="card kpi-card kpi-highlight">
                    <div className="kpi-head">
                        <span className="kpi-label">Total Equity</span>
                        <span className={`kpi-badge ${kpis.roi_percent < 0 ? 'neg' : ''}`}>
                            {fmtPct(kpis.roi_percent)}
                        </span>
                    </div>
                    <div className="kpi-value mono">{fmt(kpis.current_equity)}</div>
                    <div className="kpi-foot">
                        <span>Modal: <strong className="mono">{fmt(kpis.initial_balance)}</strong></span>
                        <span>Peak: <strong className="mono">{fmt(kpis.high_water_mark)}</strong></span>
                    </div>
                </div>

                <div className="card kpi-card">
                    <div className="kpi-head">
                        <span className="kpi-label">Net P&amp;L Total</span>
                        <span className="kpi-sub-pill mono">
                            {kpis.total_pips > 0 ? '+' : ''}{kpis.total_pips} pips
                        </span>
                    </div>
                    <div className={`kpi-value mono ${kpis.net_pnl > 0 ? 'text-pos' : kpis.net_pnl < 0 ? 'text-neg' : ''}`}>
                        {fmt(kpis.net_pnl, true)}
                    </div>
                    <div className="kpi-foot">
                        <span>Gross: <strong className="mono">{fmt(kpis.gross_pnl, true)}</strong></span>
                        <span>Fee/Swap: <strong className="mono">{fmt(netFees, true)}</strong></span>
                    </div>
                </div>

                <div className="card kpi-card">
                    <div className="kpi-head">
                        <span className="kpi-label">Win Rate</span>
                        <span className="kpi-sub-pill">{kpis.total_trades} trades</span>
                    </div>
                    <div className="kpi-value mono">{Number(kpis.win_rate || 0).toFixed(1)}%</div>
                    <div className="winrate-bar">
                        <div className="winrate-fill-win" style={{ width: `${winBarPct}%` }} />
                        <div className="winrate-fill-loss" style={{ width: `${lossBarPct}%` }} />
                    </div>
                    <div className="kpi-foot">
                        <span className="text-pos">{kpis.wins} Win</span>
                        <span className="text-neg">{kpis.losses} Loss</span>
                        <span className={kpis.streak_type === 'WIN' ? 'text-pos' : kpis.streak_type === 'LOSS' ? 'text-neg' : 'text-muted'}>
                            {kpis.streak_type && kpis.streak_count > 0
                                ? `Streak: ${kpis.streak_count}${kpis.streak_type === 'WIN' ? 'W' : 'L'}`
                                : '—'}
                        </span>
                    </div>
                </div>

                <div className="card kpi-card">
                    <div className="kpi-head">
                        <span className="kpi-label">Profit Factor</span>
                        <span className="kpi-sub-pill mono">
                            {kpis.avg_r !== null ? `Avg R: ${kpis.avg_r > 0 ? '+' : ''}${kpis.avg_r}R` : 'Avg R: —'}
                        </span>
                    </div>
                    <div className="kpi-value mono">
                        {kpis.profit_factor === null ? '∞' : Number(kpis.profit_factor || 0).toFixed(2)}
                    </div>
                    <div className="kpi-foot">
                        <span>
                            Expectancy:{' '}
                            <strong className={`mono ${kpis.expectancy >= 0 ? 'text-pos' : 'text-neg'}`}>
                                {fmt(kpis.expectancy, true)}
                            </strong>
                        </span>
                        <span>
                            Payoff:{' '}
                            <strong className="mono">
                                {kpis.payoff_ratio === null ? '∞' : `${Number(kpis.payoff_ratio || 0).toFixed(2)}x`}
                            </strong>
                        </span>
                    </div>
                </div>

                <div className="card kpi-card">
                    <div className="kpi-head">
                        <span className="kpi-label">Max Drawdown</span>
                        <span className="kpi-sub-pill text-neg mono">
                            -{Number(kpis.max_drawdown_percent || 0).toFixed(2)}%
                        </span>
                    </div>
                    <div className="kpi-value mono text-neg">
                        {kpis.max_drawdown_dollar > 0 ? `-${fmt(kpis.max_drawdown_dollar)}` : fmt(0)}
                    </div>
                    <div className="kpi-foot">
                        <span>Avg Win: <strong className="mono text-pos">{fmt(kpis.avg_win, true)}</strong></span>
                        <span>Avg Loss: <strong className="mono text-neg">{kpis.avg_loss > 0 ? `-${fmt(kpis.avg_loss)}` : fmt(0)}</strong></span>
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div className="charts-grid">
                <div className="card">
                    <div className="card-header">
                        <div>
                            <h2 className="card-title">Kurva Equity &amp; Pertumbuhan Portofolio</h2>
                            <p className="card-subtitle">Data live dari MySQL berdasarkan urutan posisi close</p>
                        </div>
                        <div className="segmented">
                            {[
                                ['equity', 'Equity ($)'],
                                ['pnl', 'Kumulatif P&L'],
                                ['drawdown', 'Drawdown (%)'],
                            ].map(([m, label]) => (
                                <button
                                    key={m}
                                    type="button"
                                    className={`seg-btn ${chartMode === m ? 'active' : ''}`}
                                    onClick={() => setChartMode(m)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <EquityCurveChart
                        data={data?.equity_curve || []}
                        initialBalance={kpis.initial_balance}
                        mode={chartMode}
                        theme={theme}
                        currency={currency}
                    />
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <h2 className="card-title">P&amp;L Harian</h2>
                            <p className="card-subtitle">Net profit &amp; loss per hari trading</p>
                        </div>
                        <button className="btn-link" type="button" onClick={() => onJump('calendar')}>
                            Lihat Kalender &rarr;
                        </button>
                    </div>
                    <DailyPnlBarChart data={data?.daily_series || []} theme={theme} currency={currency} />
                </div>
            </div>

            {/* Lower Analytics Row */}
            <div className="bottom-grid">
                <div className="card">
                    <div className="card-header">
                        <div>
                            <h2 className="card-title">Performa per Instrumen (Forex &amp; Gold)</h2>
                            <p className="card-subtitle">Breakdown profitabilitas berdasarkan pair</p>
                        </div>
                    </div>
                    <div className="breakdown-list">
                        {byInstrument.length === 0 ? (
                            <div className="empty-inline">Belum ada posisi close yang tercatat.</div>
                        ) : (
                            byInstrument.map((item) => {
                                const badge = getInstrumentBadge(item.category, item.key);
                                const isPos = item.net_pnl >= 0;
                                const widthPct = Math.max(4, Math.round((Math.abs(item.net_pnl) / maxInstAbs) * 100));
                                return (
                                    <div className="breakdown-item" key={item.key}>
                                        <div className="breakdown-top">
                                            <span className="pair-tag">
                                                {formatExnessSymbol(item.key, accountType)}
                                                <span className={`pair-badge ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                            </span>
                                            <strong className={`mono ${isPos ? 'text-pos' : 'text-neg'}`}>
                                                {fmt(item.net_pnl, true)}
                                            </strong>
                                        </div>
                                        <div className="breakdown-bar-bg">
                                            <div
                                                className="breakdown-bar-fill"
                                                style={{
                                                    width: `${widthPct}%`,
                                                    background: isPos ? 'var(--accent)' : 'var(--danger)',
                                                }}
                                            />
                                        </div>
                                        <div className="breakdown-meta">
                                            <span>{item.trades} trades · WR {item.win_rate}% ({item.wins}W/{item.losses}L)</span>
                                            <span className="mono">{item.pips > 0 ? '+' : ''}{item.pips} pips · {item.lots} lot</span>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <h2 className="card-title">Posisi Close Terbaru</h2>
                            <p className="card-subtitle">6 eksekusi terakhir tersimpan di MySQL</p>
                        </div>
                        <button className="btn-link" type="button" onClick={() => onJump('trades')}>
                            Semua Riwayat &rarr;
                        </button>
                    </div>
                    <div className="table-wrap">
                        <table className="data-table compact-table">
                            <thead>
                                <tr>
                                    <th>Tanggal</th>
                                    <th>Pair</th>
                                    <th>Side</th>
                                    <th className="num">Lot</th>
                                    <th className="num">Pips</th>
                                    <th className="num">Net P&amp;L</th>
                                    <th className="num">Equity</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentTrades.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="empty-inline">
                                            Belum ada riwayat posisi close. Klik <strong>+ Tambah Posisi Close</strong> untuk memulai.
                                        </td>
                                    </tr>
                                ) : (
                                    recentTrades.map((t) => (
                                        <tr
                                            key={t.id}
                                            className="clickable-row"
                                            onClick={() => onViewTrade && onViewTrade(t)}
                                            title="Klik untuk melihat detail & bukti screenshot chart"
                                        >
                                            <td className="mono">{t.close_date}</td>
                                            <td className="mono">
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                                    <strong>{formatExnessSymbol(t.symbol, accountType)}</strong>
                                                    {t.screenshot_url && <ImageIcon size={13} className="text-pos" title="Ada bukti screenshot chart" />}
                                                </span>
                                            </td>
                                            <td><span className={`side-badge ${t.direction.toLowerCase()}`}>{t.direction}</span></td>
                                            <td className="num mono">{Number(t.lots).toFixed(2)}</td>
                                            <td className={`num mono ${t.pips > 0 ? 'text-pos' : t.pips < 0 ? 'text-neg' : ''}`}>
                                                {t.pips > 0 ? '+' : ''}{t.pips}
                                            </td>
                                            <td className={`num mono ${t.net_pnl > 0 ? 'text-pos' : t.net_pnl < 0 ? 'text-neg' : ''}`}>
                                                <strong>{fmt(t.net_pnl, true)}</strong>
                                            </td>
                                            <td className="num mono">{fmt(t.equity_after)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
