import React, { useState } from 'react';
import { ExternalLink, Image as ImageIcon, Pencil, Trash2, X, ZoomIn } from 'lucide-react';
import { formatExnessSymbol, getInstrumentBadge } from '../utils/exness';
import { fmtMoney, fmtPct, fmtPrice } from '../utils/forex';

export default function TradeDetailModal({
    trade,
    currency = 'USD',
    accountType = 'STANDARD',
    onClose,
    onEdit,
    onDelete,
}) {
    const [zoomOpen, setZoomOpen] = useState(false);

    if (!trade) return null;

    const fmt = (v, s = false) => fmtMoney(v, currency, s);
    const badge = getInstrumentBadge(trade.instrument_category, trade.symbol);
    const displaySymbol = formatExnessSymbol(trade.symbol, accountType);
    const feeNet = -Number(trade.commission || 0) + Number(trade.swap || 0);

    return (
        <>
            <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
                <div className="modal modal-lg" role="dialog" aria-modal="true">
                    <div className="modal-header">
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <h2 className="mono" style={{ margin: 0 }}>{displaySymbol}</h2>
                                <span className={`pair-badge ${badge.cls}`}>{badge.label}</span>
                                <span className={`side-badge ${trade.direction.toLowerCase()}`}>{trade.direction}</span>
                                <span className={`outcome-pill ${trade.outcome.toLowerCase()}`}>{trade.outcome}</span>
                            </div>
                            <p className="modal-sub">
                                Close: {(trade.closed_at || trade.close_date).replace('T', ' ')} · Sesi {trade.session} · Setup {trade.setup_name}
                            </p>
                        </div>
                        <button className="icon-btn" type="button" onClick={onClose} aria-label="Tutup">
                            <X size={18} />
                        </button>
                    </div>

                    <div className="modal-body detail-modal-grid">
                        {/* Left: Metrics & Notes */}
                        <div className="detail-info-col">
                            <div className="detail-pnl-hero">
                                <div>
                                    <div className="calc-hero-label">Net P&amp;L Realisasi</div>
                                    <div className={`detail-pnl-val mono ${trade.net_pnl > 0 ? 'text-pos' : trade.net_pnl < 0 ? 'text-neg' : ''}`}>
                                        {fmt(trade.net_pnl, true)}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div className={`mono ${trade.pips > 0 ? 'text-pos' : trade.pips < 0 ? 'text-neg' : ''}`} style={{ fontWeight: 700, fontSize: 15 }}>
                                        {trade.pips > 0 ? '+' : ''}{trade.pips} pips
                                    </div>
                                    <div className="mono text-muted" style={{ fontSize: 12 }}>
                                        {trade.r_multiple !== null ? `${trade.r_multiple > 0 ? '+' : ''}${trade.r_multiple}R` : 'No SL'} · {fmtPct(trade.roi_percent)}
                                    </div>
                                </div>
                            </div>

                            <div className="detail-metrics-grid">
                                <div className="detail-metric">
                                    <span>Volume</span>
                                    <strong className="mono">{Number(trade.lots).toFixed(2)} lot</strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Entry &rarr; Exit</span>
                                    <strong className="mono">
                                        {fmtPrice(trade.entry_price, trade.price_decimals)} &rarr; {fmtPrice(trade.exit_price, trade.price_decimals)}
                                    </strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Stop Loss</span>
                                    <strong className="mono">{trade.stop_loss ? fmtPrice(trade.stop_loss, trade.price_decimals) : '—'}</strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Take Profit</span>
                                    <strong className="mono">{trade.take_profit ? fmtPrice(trade.take_profit, trade.price_decimals) : '—'}</strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Gross P&amp;L</span>
                                    <strong className="mono">{fmt(trade.gross_pnl, true)}</strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Komisi &amp; Swap</span>
                                    <strong className="mono">{fmt(feeNet, true)}</strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Risiko SL / Planned R:R</span>
                                    <strong className="mono">
                                        {trade.risk_amount ? fmt(trade.risk_amount) : '—'}
                                        {trade.planned_rr ? ` (1:${trade.planned_rr})` : ''}
                                    </strong>
                                </div>
                                <div className="detail-metric">
                                    <span>Equity Sebelum &rarr; Sesudah</span>
                                    <strong className="mono">{fmt(trade.equity_before)} &rarr; {fmt(trade.equity_after)}</strong>
                                </div>
                            </div>

                            <div className="detail-notes-box">
                                <div className="detail-section-lbl">Catatan &amp; Evaluasi Posisi</div>
                                <p>{trade.notes || 'Tidak ada catatan untuk posisi ini.'}</p>
                            </div>

                            <div className="modal-actions" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                                <button
                                    type="button"
                                    className="btn btn-danger-outline btn-sm"
                                    onClick={() => { onClose(); onDelete(trade); }}
                                >
                                    <Trash2 size={14} />
                                    Hapus Posisi
                                </button>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Tutup</button>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => { onClose(); onEdit(trade); }}
                                    >
                                        <Pencil size={14} />
                                        Edit &amp; Upload Bukti
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Right: Uploaded Chart Screenshot Proof */}
                        <div className="detail-screenshot-col">
                            <div className="detail-section-lbl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span>Bukti Hasil / Screenshot Chart</span>
                                {trade.screenshot_url && (
                                    <a
                                        href={trade.screenshot_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn-link"
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}
                                    >
                                        Buka Tab Baru <ExternalLink size={12} />
                                    </a>
                                )}
                            </div>

                            {trade.screenshot_url ? (
                                <div className="screenshot-stage" onClick={() => setZoomOpen(true)} title="Klik untuk memperbesar">
                                    <img src={trade.screenshot_url} alt={`Bukti chart ${displaySymbol}`} />
                                    <div className="screenshot-zoom-hint">
                                        <ZoomIn size={14} />
                                        Klik untuk perbesar
                                    </div>
                                </div>
                            ) : (
                                <div className="screenshot-empty">
                                    <ImageIcon size={32} className="text-muted" />
                                    <div>Belum ada screenshot chart yang diunggah.</div>
                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-sm mt-6"
                                        onClick={() => { onClose(); onEdit(trade); }}
                                    >
                                        Upload Screenshot Sekarang
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {zoomOpen && trade.screenshot_url && (
                <div className="lightbox-backdrop" onClick={() => setZoomOpen(false)}>
                    <button className="lightbox-close" type="button" onClick={() => setZoomOpen(false)} aria-label="Tutup Zoom">
                        <X size={22} />
                    </button>
                    <img
                        src={trade.screenshot_url}
                        alt={`Zoom bukti chart ${displaySymbol}`}
                        className="lightbox-img"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}
        </>
    );
}
