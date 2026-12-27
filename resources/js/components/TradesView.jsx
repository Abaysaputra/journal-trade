import React from 'react';
import { Download, Image as ImageIcon, Search } from 'lucide-react';
import { api } from '../services/api';
import { fmtMoney, fmtPrice } from '../utils/forex';
import { formatExnessSymbol, getInstrumentBadge } from '../utils/exness';

export default function TradesView({
    trades = [],
    accountId,
    currency = 'USD',
    accountType = 'STANDARD',
    search,
    onSearchChange,
    onViewTrade,
    onEditTrade,
    onDeleteTrade,
}) {
    const fmt = (v, s = false) => fmtMoney(v, currency, s);
    return (
        <div className="card">
            <div className="trades-toolbar">
                <div className="search-box">
                    <Search size={16} />
                    <input
                        type="text"
                        placeholder="Cari pair, setup, sesi, atau catatan..."
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                </div>

                <div className="trades-actions">
                    {accountId && (
                        <a
                            className="btn btn-ghost btn-sm"
                            href={api.getExportCsvUrl(accountId)}
                            style={{ textDecoration: 'none' }}
                        >
                            <Download size={14} />
                            Export CSV (MySQL)
                        </a>
                    )}
                </div>
            </div>

            <div className="table-wrap">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Waktu Close</th>
                            <th>Instrumen</th>
                            <th>Arah</th>
                            <th className="num">Lot</th>
                            <th className="num">Entry &rarr; Exit</th>
                            <th className="num">Pips</th>
                            <th className="num">R-Mult</th>
                            <th className="num">Fee / Swap</th>
                            <th className="num">Net P&amp;L</th>
                            <th className="num">Equity Akhir</th>
                            <th>Setup &amp; Sesi</th>
                            <th>Bukti</th>
                            <th className="num">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        {trades.length === 0 ? (
                            <tr>
                                <td colSpan="13" className="empty-inline">
                                    Tidak ada posisi close yang cocok dengan filter saat ini.
                                </td>
                            </tr>
                        ) : (
                            trades.map((t) => {
                                const badge = getInstrumentBadge(t.instrument_category, t.symbol);
                                const feeNet = -Number(t.commission || 0) + Number(t.swap || 0);
                                return (
                                    <tr key={t.id} className="clickable-row" onClick={() => onViewTrade && onViewTrade(t)}>
                                        <td className="mono">{(t.closed_at || t.close_date).replace('T', ' ')}</td>
                                        <td>
                                            <span className="pair-tag">
                                                {formatExnessSymbol(t.symbol, accountType)}
                                                <span className={`pair-badge ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                            </span>
                                        </td>
                                        <td><span className={`side-badge ${t.direction.toLowerCase()}`}>{t.direction}</span></td>
                                        <td className="num mono">{Number(t.lots).toFixed(2)}</td>
                                        <td className="num mono">
                                            {fmtPrice(t.entry_price, t.price_decimals)} &rarr; {fmtPrice(t.exit_price, t.price_decimals)}
                                        </td>
                                        <td className={`num mono ${t.pips > 0 ? 'text-pos' : t.pips < 0 ? 'text-neg' : ''}`}>
                                            {t.pips > 0 ? '+' : ''}{t.pips}
                                        </td>
                                        <td className={`num mono ${t.r_multiple > 0 ? 'text-pos' : t.r_multiple < 0 ? 'text-neg' : 'text-muted'}`}>
                                            {t.r_multiple !== null ? `${t.r_multiple > 0 ? '+' : ''}${t.r_multiple}R` : '—'}
                                        </td>
                                        <td className="num mono text-muted">{fmt(feeNet, true)}</td>
                                        <td className={`num mono ${t.net_pnl > 0 ? 'text-pos' : t.net_pnl < 0 ? 'text-neg' : ''}`}>
                                            <strong>{fmt(t.net_pnl, true)}</strong>
                                        </td>
                                        <td className="num mono">{fmt(t.equity_after)}</td>
                                        <td>
                                            <span className="setup-chip">{t.setup_name}</span>{' '}
                                            <span className="text-muted" style={{ fontSize: 11 }}>{t.session}</span>
                                        </td>
                                        <td>
                                            {t.screenshot_url ? (
                                                <button
                                                    type="button"
                                                    className="proof-pill"
                                                    onClick={(e) => { e.stopPropagation(); onViewTrade && onViewTrade(t); }}
                                                >
                                                    <ImageIcon size={12} />
                                                    Lihat
                                                </button>
                                            ) : (
                                                <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                            )}
                                        </td>
                                        <td className="num" onClick={(e) => e.stopPropagation()}>
                                            <div className="action-btns">
                                                <button type="button" className="row-btn" onClick={() => onViewTrade && onViewTrade(t)}>Detail</button>
                                                <button type="button" className="row-btn" onClick={() => onEditTrade(t)}>Edit</button>
                                                <button type="button" className="row-btn del" onClick={() => onDeleteTrade(t)}>Hapus</button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
