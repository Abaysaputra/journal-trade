import React, { useEffect, useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, ImagePlus, Trash2, X } from 'lucide-react';
import {
    formatExnessSymbol,
    getExnessCommissionPerLot,
    getExnessRule,
    getInstrumentUnitLabel,
    normalizeExnessSymbol,
} from '../utils/exness';
import {
    calculateTradePreview,
    detectSession,
    fmtMoney,
    fmtPct,
    parseDecimalInput,
} from '../utils/forex';

const PLACEHOLDERS = {
    XAUUSD: ['2650.000', '2660.000', '2645.000', '2665.000'],
    XAGUSD: ['31.200', '31.650', '30.950', '31.800'],
    USTEC: ['21500.00', '21600.00', '21450.00', '21650.00'],
    BTCUSD: ['95000.00', '96000.00', '94500.00', '96500.00'],
    EURUSD: ['1.08200', '1.08650', '1.08000', '1.08700'],
    GBPUSD: ['1.26500', '1.27000', '1.26250', '1.27100'],
    USDJPY: ['154.200', '154.850', '153.900', '155.000'],
    GBPJPY: ['194.500', '195.200', '194.100', '195.400'],
};

export default function TradeModal({
    trade,
    presetDate,
    account,
    instruments,
    setups,
    onClose,
    onSubmit,
}) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timePart = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const defaultDate = presetDate || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const defaultInst = instruments.find((i) => i.symbol === 'XAUUSD') || instruments[0];
    const exnessRule = getExnessRule(account?.account_type);
    const currency = account?.currency || exnessRule.defaultCurrency || 'USD';

    const [form, setForm] = useState(() => {
        if (trade) {
            return {
                instrument_id: String(trade.instrument_id),
                custom_symbol: '',
                direction: trade.direction,
                lots: String(trade.lots),
                entry_price: String(trade.entry_price),
                exit_price: String(trade.exit_price),
                stop_loss: trade.stop_loss ?? '',
                take_profit: trade.take_profit ?? '',
                commission: String(trade.commission ?? 0),
                swap: String(trade.swap ?? 0),
                conversion_rate: trade.conversion_rate ?? '',
                use_manual_pnl: Boolean(trade.use_manual_pnl),
                manual_pnl: trade.use_manual_pnl ? String(trade.net_pnl) : '',
                opened_at: trade.opened_at || '',
                closed_at: trade.closed_at || `${defaultDate}T${timePart}`,
                session: trade.session || 'London',
                trade_setup_id: trade.trade_setup_id ? String(trade.trade_setup_id) : '',
                setup_name: trade.setup_name || '',
                notes: trade.notes || '',
            };
        }
        const initialLots = 0.01;
        const commRate = getExnessCommissionPerLot(account, defaultInst);
        return {
            instrument_id: defaultInst ? String(defaultInst.id) : 'CUSTOM',
            custom_symbol: '',
            direction: 'BUY',
            lots: '0.01',
            entry_price: '',
            exit_price: '',
            stop_loss: '',
            take_profit: '',
            commission: (initialLots * commRate).toFixed(2),
            swap: '0',
            conversion_rate: '',
            use_manual_pnl: false,
            manual_pnl: '',
            opened_at: `${defaultDate}T${pad(Math.max(0, now.getHours() - 1))}:${pad(now.getMinutes())}`,
            closed_at: `${defaultDate}T${timePart}`,
            session: detectSession(`${defaultDate}T${timePart}`),
            trade_setup_id: setups[0] ? String(setups[0].id) : '',
            setup_name: '',
            notes: '',
        };
    });

    const [saving, setSaving] = useState(false);
    const [screenshotFile, setScreenshotFile] = useState(null);
    const [screenshotPreview, setScreenshotPreview] = useState(() => trade?.screenshot_url || null);
    const [removeScreenshot, setRemoveScreenshot] = useState(false);

    // Revoke blob object URLs to prevent memory leaks
    useEffect(() => {
        return () => {
            if (screenshotPreview && screenshotPreview.startsWith('blob:')) {
                URL.revokeObjectURL(screenshotPreview);
            }
        };
    }, [screenshotPreview]);

    // Allow direct Ctrl+V screenshot paste from TradingView / MT5 / Snipping Tool!
    useEffect(() => {
        const onPaste = (e) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.type && item.type.startsWith('image/')) {
                    const file = item.getAsFile();
                    if (file) {
                        handleSelectFile(file);
                        break;
                    }
                }
            }
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    const handleSelectFile = (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            window.alert('Ukuran screenshot maksimal 5 MB.');
            return;
        }
        setScreenshotFile(file);
        setRemoveScreenshot(false);
        const url = URL.createObjectURL(file);
        setScreenshotPreview(url);
    };

    const handleClearScreenshot = () => {
        setScreenshotFile(null);
        setScreenshotPreview(null);
        if (trade?.screenshot_url) {
            setRemoveScreenshot(true);
        }
    };

    const activeInstrument = useMemo(() => {
        if (form.instrument_id === 'CUSTOM') {
            const sym = normalizeExnessSymbol(form.custom_symbol || 'XAUUSD');
            const existing = instruments.find((i) => i.symbol === sym);
            if (existing) return existing;
            const isGold = sym.startsWith('XAU');
            const isSilver = sym.startsWith('XAG');
            const isJpy = sym.endsWith('JPY');
            return {
                symbol: sym,
                category: isGold || isSilver ? 'GOLD_METALS' : 'CUSTOM',
                contract_size: isGold ? 100 : isSilver ? 5000 : 100000,
                pip_size: isGold ? 0.1 : isJpy || isSilver ? 0.01 : 0.0001,
                price_decimals: isGold || isJpy || isSilver ? 3 : 5,
                quote_currency: sym.length >= 6 ? sym.slice(3, 6) : 'USD',
                base_is_usd: sym.startsWith('USD'),
                default_quote_to_usd: isJpy ? 1 / 155 : 1,
                zero_commission_per_lot: isGold ? 11 : 7,
            };
        }
        return instruments.find((i) => String(i.id) === String(form.instrument_id)) || defaultInst;
    }, [form.instrument_id, form.custom_symbol, instruments, defaultInst]);

    const preview = useMemo(
        () => calculateTradePreview(activeInstrument, form, account),
        [activeInstrument, form, account]
    );

    const entryNum = parseDecimalInput(form.entry_price);
    const exitNum = parseDecimalInput(form.exit_price);
    const hasPrices = entryNum > 0 && exitNum > 0;
    const needsCrossRate = activeInstrument && activeInstrument.quote_currency !== 'USD' && !activeInstrument.base_is_usd;
    const ph = PLACEHOLDERS[activeInstrument?.symbol] || ['1.00000', '1.00500', '0.99800', '1.00600'];

    const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    const handleInstrumentChange = (newId) => {
        const nextInst = instruments.find((i) => String(i.id) === String(newId));
        const lotsNum = parseDecimalInput(form.lots) || 0;
        const commRate = getExnessCommissionPerLot(account, nextInst || activeInstrument);
        setForm((prev) => ({
            ...prev,
            instrument_id: newId,
            commission: (lotsNum * commRate).toFixed(2),
        }));
    };

    const handleLotsChange = (val) => {
        const lotsNum = parseDecimalInput(val) || 0;
        const commRate = getExnessCommissionPerLot(account, activeInstrument);
        setForm((prev) => ({
            ...prev,
            lots: val,
            commission: (lotsNum * commRate).toFixed(2),
        }));
    };

    const groupedInstruments = useMemo(() => ({
        GOLD_METALS: instruments.filter((i) => i.category === 'GOLD_METALS'),
        INDICES_CRYPTO: instruments.filter((i) => i.category === 'INDICES' || i.category === 'CRYPTO'),
        FOREX_MAJOR: instruments.filter((i) => i.category === 'FOREX_MAJOR'),
        FOREX_CROSS: instruments.filter((i) => i.category === 'FOREX_CROSS' || i.category === 'CUSTOM'),
    }), [instruments]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const lotsVal = parseDecimalInput(form.lots);
        if (!(lotsVal > 0) || !(entryNum > 0) || !(exitNum > 0)) {
            window.alert('Pastikan Volume Lot, Harga Entry, dan Harga Close valid (gunakan titik "." untuk desimal, misal 2650.50 atau 1.08500).');
            return;
        }
        setSaving(true);
        try {
            const slNum = parseDecimalInput(form.stop_loss);
            const tpNum = parseDecimalInput(form.take_profit);
            const convNum = parseDecimalInput(form.conversion_rate);
            const manualNum = parseDecimalInput(form.manual_pnl);
            const payload = {
                trading_account_id: account.id,
                instrument_id: form.instrument_id === 'CUSTOM' ? null : Number(form.instrument_id),
                custom_symbol: form.instrument_id === 'CUSTOM' ? form.custom_symbol : null,
                trade_setup_id: form.trade_setup_id ? Number(form.trade_setup_id) : null,
                setup_name: !form.trade_setup_id ? form.setup_name : null,
                direction: form.direction,
                lots: lotsVal,
                entry_price: entryNum,
                exit_price: exitNum,
                stop_loss: !isNaN(slNum) && slNum > 0 ? slNum : null,
                take_profit: !isNaN(tpNum) && tpNum > 0 ? tpNum : null,
                commission: Math.abs(parseDecimalInput(form.commission) || 0),
                swap: parseDecimalInput(form.swap) || 0,
                conversion_rate: !isNaN(convNum) && convNum > 0 ? convNum : null,
                use_manual_pnl: Boolean(form.use_manual_pnl),
                manual_pnl: form.use_manual_pnl && !isNaN(manualNum) ? manualNum : null,
                session: form.session,
                opened_at: form.opened_at || null,
                closed_at: form.closed_at,
                notes: form.notes,
            };
            await onSubmit(payload, trade?.id || null, screenshotFile, removeScreenshot);
        } finally {
            setSaving(false);
        }
    };

    const riskGuard = account?.risk_guard || null;
    const isTodayTrade = (form.closed_at || '').slice(0, 10) === (riskGuard?.date || '');
    const projectedRiskAlert = useMemo(() => {
        if (!riskGuard || !isTodayTrade) return null;
        if (riskGuard.is_overtrade) {
            return {
                level: 'overtrade',
                title: 'ALERT OVER-TRADE HARI INI!',
                text: riskGuard.reasons.join(' ') || 'Batas risiko harian akun Anda sudah tercapai.',
            };
        }
        if ((hasPrices || form.use_manual_pnl) && preview.netPnl < 0) {
            const wasLossToday = Boolean(trade && trade.close_date === riskGuard.date && trade.outcome === 'LOSS');
            const prevPnlToday = (trade && trade.close_date === riskGuard.date) ? Number(trade.net_pnl || 0) : 0;
            const nextLosses = riskGuard.daily_losses + (wasLossToday ? 0 : 1);
            const nextNetPnl = riskGuard.daily_net_pnl - prevPnlToday + preview.netPnl;
            const nextLossAmount = nextNetPnl < 0 ? Math.abs(nextNetPnl) : 0;
            const willBreachSl = riskGuard.max_daily_losses > 0 && nextLosses >= riskGuard.max_daily_losses;
            const willBreachEq = riskGuard.effective_max_loss_amount > 0 && nextLossAmount >= riskGuard.effective_max_loss_amount;
            if (willBreachSl || willBreachEq) {
                return {
                    level: 'overtrade',
                    title: 'POSISI INI MEMICU BATAS OVER-TRADE!',
                    text: `Jika disimpan, hari ini menjadi ${nextLosses}/${riskGuard.max_daily_losses}x SL dengan minus ${fmtMoney(nextLossAmount, currency)} (batas maks: ${fmtMoney(riskGuard.effective_max_loss_amount, currency)}).`,
                };
            }
        }
        return null;
    }, [riskGuard, isTodayTrade, hasPrices, form.use_manual_pnl, preview.netPnl, trade, currency]);

    const currentEquity = Number(account?.current_equity ?? account?.initial_balance ?? 1000);
    const netFees = -preview.commission + preview.swap;
    const newEquity = currentEquity + (hasPrices || form.use_manual_pnl ? preview.netPnl : 0);
    const displaySymbol = formatExnessSymbol(activeInstrument?.symbol, account?.account_type);
    const lotsNumeric = parseDecimalInput(form.lots) || 0;
    const effectiveUnits = (preview.effectiveContractSize * lotsNumeric);

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal modal-lg" role="dialog" aria-modal="true">
                <div className="modal-header">
                    <div>
                        <h2>{trade ? 'Edit Posisi Close' : 'Tambah Rekap Posisi Close'}</h2>
                        <p className="modal-sub">
                            Mengikuti aturan resmi <strong>{exnessRule.label}</strong> ({exnessRule.spreadInfo}).
                        </p>
                    </div>
                    <button className="icon-btn" type="button" onClick={onClose} aria-label="Tutup">
                        <X size={18} />
                    </button>
                </div>

                <form className="modal-body trade-modal-grid" onSubmit={handleSubmit}>
                    <div className="trade-form-col">
                        {projectedRiskAlert && (
                            <div className="overtrade-inline-alert" role="alert">
                                <AlertOctagon size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                                <div>
                                    <strong>{projectedRiskAlert.title}</strong>
                                    <div>{projectedRiskAlert.text}</div>
                                </div>
                            </div>
                        )}

                        <div className="exness-rule-strip">
                            <span className="exness-chip">{exnessRule.label}</span>
                            <span>{exnessRule.contractInfo}</span>
                        </div>

                        <div className="form-row-2">
                            <div className="form-group">
                                <label>Instrumen / Pair ({exnessRule.suffix ? `Suffix ${exnessRule.suffix}` : 'Exness'})</label>
                                <select
                                    value={form.instrument_id}
                                    onChange={(e) => handleInstrumentChange(e.target.value)}
                                >
                                    <optgroup label="Gold & Metals">
                                        {groupedInstruments.GOLD_METALS.map((i) => (
                                            <option key={i.id} value={i.id}>
                                                {formatExnessSymbol(i.symbol, account?.account_type)} — {i.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="Indices & Crypto (USTEC / BTC)">
                                        {groupedInstruments.INDICES_CRYPTO.map((i) => (
                                            <option key={i.id} value={i.id}>
                                                {formatExnessSymbol(i.symbol, account?.account_type)} — {i.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="Forex Majors">
                                        {groupedInstruments.FOREX_MAJOR.map((i) => (
                                            <option key={i.id} value={i.id}>
                                                {formatExnessSymbol(i.symbol, account?.account_type)} — {i.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="Forex Crosses & Custom">
                                        {groupedInstruments.FOREX_CROSS.map((i) => (
                                            <option key={i.id} value={i.id}>
                                                {formatExnessSymbol(i.symbol, account?.account_type)} — {i.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <option value="CUSTOM">+ Pair Custom Baru...</option>
                                </select>
                                {form.instrument_id === 'CUSTOM' && (
                                    <input
                                        type="text"
                                        className="mt-6"
                                        required
                                        placeholder="Contoh: XAUUSDm, XAUUSDc, CADJPY"
                                        value={form.custom_symbol}
                                        onChange={(e) => setField('custom_symbol', e.target.value)}
                                    />
                                )}
                            </div>

                            <div className="form-group">
                                <label>Arah Posisi</label>
                                <div className="direction-toggle">
                                    <button
                                        type="button"
                                        className={`dir-btn buy ${form.direction === 'BUY' ? 'active' : ''}`}
                                        onClick={() => setField('direction', 'BUY')}
                                    >
                                        BUY / LONG
                                    </button>
                                    <button
                                        type="button"
                                        className={`dir-btn sell ${form.direction === 'SELL' ? 'active' : ''}`}
                                        onClick={() => setField('direction', 'SELL')}
                                    >
                                        SELL / SHORT
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="form-row-3">
                            <div className="form-group">
                                <label>Volume ({account?.account_type === 'STANDARD_CENT' ? 'Cent Lot' : 'Lot'})</label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    required
                                    value={form.lots}
                                    onChange={(e) => handleLotsChange(e.target.value)}
                                />
                                <div className="quick-lots">
                                    {['0.01', '0.02', '0.05', '0.10', '1.00'].map((l) => (
                                        <button key={l} type="button" onClick={() => handleLotsChange(l)}>{l}</button>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Harga Entry <span className="opt">(titik = desimal)</span></label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    required
                                    placeholder={ph[0]}
                                    value={form.entry_price}
                                    onChange={(e) => setField('entry_price', e.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label>Harga Close (Exit)</label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    required
                                    placeholder={ph[1]}
                                    value={form.exit_price}
                                    onChange={(e) => setField('exit_price', e.target.value)}
                                />
                            </div>
                        </div>

                        {preview.priceWarning && (
                            <div className="warning-banner">
                                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                                <span>{preview.priceWarning}</span>
                            </div>
                        )}

                        <div className="form-row-2">
                            <div className="form-group">
                                <label>Stop Loss <span className="opt">(Opsional, untuk R-Multiple)</span></label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder={ph[2]}
                                    value={form.stop_loss}
                                    onChange={(e) => setField('stop_loss', e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label>Take Profit <span className="opt">(Opsional)</span></label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder={ph[3]}
                                    value={form.take_profit}
                                    onChange={(e) => setField('take_profit', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="form-row-2">
                            <div className="form-group">
                                <label>
                                    Komisi Exness ({currency}){' '}
                                    <span className="opt">
                                        {getExnessCommissionPerLot(account, activeInstrument) === 0
                                            ? '(Bebas komisi)'
                                            : `($${getExnessCommissionPerLot(account, activeInstrument)}/lot)`}
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={form.commission}
                                    onChange={(e) => setField('commission', e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label>Swap ({currency}) <span className="opt">(Exness Extended Swap-Free = 0)</span></label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={form.swap}
                                    onChange={(e) => setField('swap', e.target.value)}
                                />
                            </div>
                        </div>

                        {needsCrossRate && (
                            <div className="form-group">
                                <label>
                                    Kurs Konversi ke USD{' '}
                                    <span className="opt">
                                        ({activeInstrument.quote_currency === 'JPY'
                                            ? 'Opsional, contoh USDJPY = 155'
                                            : `Opsional, 1 ${activeInstrument.quote_currency} dalam USD`})
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="Otomatis"
                                    value={form.conversion_rate}
                                    onChange={(e) => setField('conversion_rate', e.target.value)}
                                />
                            </div>
                        )}

                        <div className="manual-pnl-row">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={form.use_manual_pnl}
                                    onChange={(e) => setField('use_manual_pnl', e.target.checked)}
                                />
                                <span>Override Net P&amp;L Manual (samakan persis dengan MT4/MT5 Exness)</span>
                            </label>
                            {form.use_manual_pnl && (
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="Contoh: 10.50 atau -5.20"
                                    value={form.manual_pnl}
                                    onChange={(e) => setField('manual_pnl', e.target.value)}
                                />
                            )}
                        </div>

                        <div className="form-row-2">
                            <div className="form-group">
                                <label>Waktu Open</label>
                                <input
                                    type="datetime-local"
                                    value={form.opened_at}
                                    onChange={(e) => setField('opened_at', e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label>Waktu Close</label>
                                <input
                                    type="datetime-local"
                                    required
                                    value={form.closed_at}
                                    onChange={(e) => setField('closed_at', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="form-row-2">
                            <div className="form-group">
                                <label>Sesi Pasar</label>
                                <select value={form.session} onChange={(e) => setField('session', e.target.value)}>
                                    <option value="Asian">Asian</option>
                                    <option value="London">London</option>
                                    <option value="London-NY Overlap">London-NY Overlap</option>
                                    <option value="New York">New York</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Setup / Strategi</label>
                                <select
                                    value={form.trade_setup_id}
                                    onChange={(e) => setField('trade_setup_id', e.target.value)}
                                >
                                    {setups.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                    <option value="">+ Setup Lainnya...</option>
                                </select>
                                {!form.trade_setup_id && (
                                    <input
                                        type="text"
                                        className="mt-6"
                                        placeholder="Nama setup baru..."
                                        value={form.setup_name}
                                        onChange={(e) => setField('setup_name', e.target.value)}
                                    />
                                )}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Catatan &amp; Evaluasi</label>
                            <textarea
                                rows={2}
                                placeholder="Alasan entry, eksekusi SL/TP, dan pelajaran..."
                                value={form.notes}
                                onChange={(e) => setField('notes', e.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label>
                                Bukti Hasil / Screenshot Chart{' '}
                                <span className="opt">(JPG/PNG/WEBP maks 5MB · bisa langsung Ctrl+V paste!)</span>
                            </label>
                            {screenshotPreview ? (
                                <div className="upload-preview-box">
                                    <img src={screenshotPreview} alt="Preview bukti chart" />
                                    <div className="upload-preview-actions">
                                        <label className="btn btn-ghost btn-sm file-btn">
                                            Ganti Gambar
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                hidden
                                                onChange={(e) => handleSelectFile(e.target.files?.[0])}
                                            />
                                        </label>
                                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleClearScreenshot}>
                                            <Trash2 size={13} />
                                            Hapus
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <label className="upload-dropzone">
                                    <ImagePlus size={20} className="text-muted" />
                                    <span>Klik untuk upload screenshot chart, atau tekan <strong>Ctrl+V</strong> untuk tempel gambar</span>
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        hidden
                                        onChange={(e) => handleSelectFile(e.target.files?.[0])}
                                    />
                                </label>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Live Exness Professional Preview */}
                    <aside className="calc-preview">
                        <div className="calc-preview-head">
                            <span className="calc-kicker">Kalkulator Exness ({exnessRule.shortLabel})</span>
                            <span className={`outcome-pill ${hasPrices || form.use_manual_pnl ? preview.outcome.toLowerCase() : ''}`}>
                                {hasPrices || form.use_manual_pnl ? preview.outcome : 'MENUNGGU HARGA'}
                            </span>
                        </div>

                        <div className="calc-hero">
                            <div className="calc-hero-label">Net P&amp;L Realisasi ({displaySymbol})</div>
                            <div className={`calc-hero-val mono ${(hasPrices || form.use_manual_pnl) ? (preview.netPnl > 0 ? 'text-pos' : preview.netPnl < 0 ? 'text-neg' : '') : ''}`}>
                                {hasPrices || form.use_manual_pnl ? fmtMoney(preview.netPnl, currency, true) : fmtMoney(0, currency)}
                            </div>
                            <div className="calc-hero-sub mono">
                                {hasPrices || form.use_manual_pnl
                                    ? `${preview.pips > 0 ? '+' : ''}${preview.pips} pips${currency === 'USC' ? ` (≈ ${fmtMoney(preview.netPnlUsdEquivalent, 'USD', true)})` : ''}`
                                    : 'Masukkan harga Entry & Exit'}
                            </div>
                        </div>

                        <div className="calc-rows">
                            <div className="calc-row">
                                <span>Volume Efektif</span>
                                <strong className="mono">
                                    {effectiveUnits.toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                                    {getInstrumentUnitLabel(activeInstrument?.category, activeInstrument?.symbol)}
                                </strong>
                            </div>
                            <div className="calc-row">
                                <span>Nilai per Pip ({activeInstrument?.pip_size})</span>
                                <strong className="mono">
                                    {currency === 'USC'
                                        ? `${preview.pipValue.toFixed(4)} USC`
                                        : `$${preview.pipValue.toFixed(preview.pipValue < 0.1 ? 4 : 2)}`} / pip
                                </strong>
                            </div>
                            <div className="calc-row">
                                <span>Gross P&amp;L</span>
                                <strong className="mono">{fmtMoney(preview.grossPnl, currency, true)}</strong>
                            </div>
                            <div className="calc-row">
                                <span>Komisi &amp; Swap</span>
                                <strong className="mono">{fmtMoney(netFees, currency, true)}</strong>
                            </div>
                            <div className="calc-divider" />
                            <div className="calc-row">
                                <span>Risiko (dari SL)</span>
                                <strong className="mono">
                                    {preview.riskAmount !== null ? `${fmtMoney(preview.riskAmount, currency)} (${preview.riskPips}p)` : 'Isi Stop Loss'}
                                </strong>
                            </div>
                            <div className="calc-row">
                                <span>R-Multiple Realisasi</span>
                                <strong className={`mono ${preview.rMultiple > 0 ? 'text-pos' : preview.rMultiple < 0 ? 'text-neg' : ''}`}>
                                    {preview.rMultiple !== null ? `${preview.rMultiple > 0 ? '+' : ''}${preview.rMultiple}R` : '—'}
                                </strong>
                            </div>
                            <div className="calc-row">
                                <span>Planned R:R (TP/SL)</span>
                                <strong className="mono">{preview.plannedRR !== null ? `1 : ${preview.plannedRR}` : '—'}</strong>
                            </div>
                            <div className="calc-divider" />
                            <div className="calc-row">
                                <span>Dampak ke Equity</span>
                                <strong className={`mono ${preview.roiPercent > 0 ? 'text-pos' : preview.roiPercent < 0 ? 'text-neg' : ''}`}>
                                    {fmtPct(preview.roiPercent)}
                                </strong>
                            </div>
                            <div className="calc-row">
                                <span>Estimasi Equity Baru</span>
                                <strong className="mono">{fmtMoney(newEquity, currency)}</strong>
                            </div>
                        </div>

                        {activeInstrument && (
                            <div className="calc-spec-note">
                                <strong>{displaySymbol}</strong> · 1 {account?.account_type === 'STANDARD_CENT' ? 'Cent Lot' : 'Lot'} ={' '}
                                {preview.effectiveContractSize.toLocaleString('en-US')}{' '}
                                {getInstrumentUnitLabel(activeInstrument.category, activeInstrument.symbol)} · 1 pip = {activeInstrument.pip_size}
                                {hasPrices && (
                                    <div className="mono" style={{ marginTop: 4, opacity: 0.9 }}>
                                        Rumus: ({preview.priceDiff > 0 ? '+' : ''}{preview.priceDiff}) × {preview.effectiveContractSize} × {lotsNumeric}
                                        {currency === 'USC' ? ' × 100¢' : ''} = {fmtMoney(preview.grossPnl, currency, true)}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="modal-actions">
                            <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
                            <button type="submit" className="btn btn-primary" disabled={saving}>
                                {saving ? 'Menyimpan...' : trade ? 'Perbarui Posisi' : 'Simpan Posisi'}
                            </button>
                        </div>
                    </aside>
                </form>
            </div>
        </div>
    );
}
