import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Save } from 'lucide-react';
import { MONTHS_ID, fmtCompactUSD, fmtMoney, fmtPct, fmtPrice } from '../utils/forex';
import { formatExnessSymbol } from '../utils/exness';

const MOODS = [
    ['', '— Pilih Mood —'],
    ['DISCIPLINED', 'Disiplin'],
    ['CONFIDENT', 'Percaya Diri'],
    ['NEUTRAL', 'Netral'],
    ['ANXIOUS', 'Cemas'],
    ['FOMO', 'FOMO'],
    ['REVENGE', 'Revenge Trading'],
];

export default function CalendarView({
    calendar,
    year,
    month,
    selectedDate,
    currency = 'USD',
    accountType = 'STANDARD',
    onSelectDate,
    onChangeMonth,
    onToday,
    onAddTradeOnDate,
    onViewTrade,
    onEditTrade,
    onDeleteTrade,
    onSaveJournal,
}) {
    const fmt = (v, s = false) => fmtMoney(v, currency, s);
    const fmtCompact = (v, s = false) => fmtCompactUSD(v, s, currency);
    const summary = calendar?.summary || {
        net_pnl: 0,
        roi_percent: 0,
        end_equity: 0,
        win_days: 0,
        loss_days: 0,
        total_trades: 0,
        best_day: null,
    };

    const selectedCell = useMemo(() => {
        if (!calendar?.weeks || !selectedDate) return null;
        for (const wk of calendar.weeks) {
            for (const day of wk.days) {
                if (day.date === selectedDate) return day;
            }
        }
        return null;
    }, [calendar, selectedDate]);

    const [mood, setMood] = useState('');
    const [summaryNote, setSummaryNote] = useState('');
    const [lessonLearned, setLessonLearned] = useState('');
    const [savingJournal, setSavingJournal] = useState(false);

    useEffect(() => {
        const j = selectedCell?.journal;
        setMood(j?.mood || '');
        setSummaryNote(j?.summary_note || '');
        setLessonLearned(j?.lesson_learned || '');
    }, [selectedCell, selectedDate]);

    const niceDate = useMemo(() => {
        if (!selectedDate) return 'Pilih tanggal';
        const [y, m, d] = selectedDate.split('-').map(Number);
        return `${d} ${MONTHS_ID[m - 1]} ${y}`;
    }, [selectedDate]);

    const handleSaveJournal = async (e) => {
        e.preventDefault();
        if (!selectedDate) return;
        setSavingJournal(true);
        try {
            await onSaveJournal({
                journal_date: selectedDate,
                mood: mood || null,
                summary_note: summaryNote,
                lesson_learned: lessonLearned,
            });
        } finally {
            setSavingJournal(false);
        }
    };

    const dayData = selectedCell?.data || null;

    return (
        <div>
            <div className="calendar-toolbar">
                <div className="cal-nav">
                    <button className="icon-btn" type="button" onClick={() => onChangeMonth(-1)} aria-label="Bulan Sebelumnya">
                        <ChevronLeft size={18} />
                    </button>
                    <h2 className="cal-month-title">{MONTHS_ID[month - 1]} {year}</h2>
                    <button className="icon-btn" type="button" onClick={() => onChangeMonth(1)} aria-label="Bulan Berikutnya">
                        <ChevronRight size={18} />
                    </button>
                    <button className="btn btn-ghost btn-sm" type="button" onClick={onToday}>
                        Bulan Ini
                    </button>
                </div>

                <div className="cal-monthly-pills">
                    <div className="cal-pill">
                        <span className="cal-pill-lbl">P&amp;L Bulan Ini</span>
                        <strong className={`mono ${summary.net_pnl > 0 ? 'text-pos' : summary.net_pnl < 0 ? 'text-neg' : ''}`}>
                            {fmt(summary.net_pnl, true)}
                        </strong>
                    </div>
                    <div className="cal-pill">
                        <span className="cal-pill-lbl">ROI Bulanan</span>
                        <strong className={`mono ${summary.roi_percent > 0 ? 'text-pos' : summary.roi_percent < 0 ? 'text-neg' : ''}`}>
                            {fmtPct(summary.roi_percent)}
                        </strong>
                    </div>
                    <div className="cal-pill">
                        <span className="cal-pill-lbl">Equity Akhir Bulan</span>
                        <strong className="mono">{fmt(summary.end_equity)}</strong>
                    </div>
                    <div className="cal-pill">
                        <span className="cal-pill-lbl">Hari Profit / Loss</span>
                        <strong className="mono">{summary.win_days}W / {summary.loss_days}L ({summary.total_trades}t)</strong>
                    </div>
                    <div className="cal-pill">
                        <span className="cal-pill-lbl">Best Day</span>
                        <strong className="mono text-pos">
                            {summary.best_day ? `${fmt(summary.best_day.net_pnl, true)} (${summary.best_day.date.slice(8)})` : '—'}
                        </strong>
                    </div>
                </div>
            </div>

            <div className="calendar-layout">
                <div className="card calendar-card">
                    <div className="cal-weekdays">
                        <div>Sen</div>
                        <div>Sel</div>
                        <div>Rab</div>
                        <div>Kam</div>
                        <div>Jum</div>
                        <div>Sab</div>
                        <div>Min</div>
                        <div className="wk-col">Mingguan</div>
                    </div>

                    <div className="cal-grid">
                        {(calendar?.weeks || []).map((wk) => {
                            const ws = wk.summary;
                            const wsCls = ws.trades > 0 ? (ws.net_pnl > 0 ? 'win' : ws.net_pnl < 0 ? 'loss' : '') : '';
                            const wsPnlCls = ws.net_pnl > 0 ? 'text-pos' : ws.net_pnl < 0 ? 'text-neg' : 'text-muted';
                            return (
                                <div className="cal-week-row" key={wk.week_number}>
                                    {wk.days.map((cell) => {
                                        const d = cell.data;
                                        const cls = ['cal-cell'];
                                        if (!cell.in_month) cls.push('outside');
                                        if (cell.is_today) cls.push('today');
                                        if (cell.date === selectedDate) cls.push('selected');
                                        if (d) {
                                            if (d.net_pnl > 0.005) cls.push('win');
                                            else if (d.net_pnl < -0.005) cls.push('loss');
                                            else cls.push('be');
                                        }
                                        return (
                                            <button
                                                type="button"
                                                key={cell.date}
                                                className={cls.join(' ')}
                                                onClick={() => onSelectDate(cell.date)}
                                            >
                                                <div className="cal-cell-top">
                                                    <span className="cal-day-num">{cell.day_num}</span>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                        {cell.is_overtrade && <span className="cal-ot-badge" title="Over-Trade pada tanggal ini">OT</span>}
                                                        {d ? <span className="cal-trade-cnt">{d.trade_count}t</span> : null}
                                                    </span>
                                                </div>
                                                {d ? (
                                                    <div>
                                                        <div className={`cal-pnl ${d.net_pnl > 0 ? 'text-pos' : d.net_pnl < 0 ? 'text-neg' : ''}`}>
                                                            {fmtCompact(d.net_pnl, true)}
                                                        </div>
                                                        <div className="cal-eq" title={`Equity Akhir: ${fmt(d.end_equity)}`}>
                                                            Eq {fmtCompact(d.end_equity)}
                                                        </div>
                                                    </div>
                                                ) : <div />}
                                            </button>
                                        );
                                    })}

                                    <div className={`cal-week-summary ${wsCls}`}>
                                        <div className="wk-label">Minggu {wk.week_number}</div>
                                        <div className={`wk-pnl ${wsPnlCls}`}>
                                            {ws.trades > 0 ? fmtCompact(ws.net_pnl, true) : '—'}
                                        </div>
                                        <div className="wk-meta">
                                            {ws.trades > 0 ? `${ws.trades} trade · ${ws.trading_days} hr` : 'Tidak ada trade'}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Day Detail + Daily Journal (MySQL daily_journals) */}
                <div className="card day-detail-card">
                    <div className="day-detail-head">
                        <div>
                            <div className="day-detail-kicker">Detail Harian</div>
                            <h3 className="day-detail-date">{niceDate}</h3>
                        </div>
                        <button
                            className="btn btn-primary btn-sm"
                            type="button"
                            onClick={() => onAddTradeOnDate(selectedDate)}
                        >
                            + Catat di Hari Ini
                        </button>
                    </div>

                    {!dayData ? (
                        <div className="empty-inline">
                            Tidak ada posisi close pada <strong>{niceDate}</strong>.
                        </div>
                    ) : (
                        <>
                            <div className="day-stats-grid">
                                <div className="day-stat-box">
                                    <span>P&amp;L Harian</span>
                                    <strong className={dayData.net_pnl > 0 ? 'text-pos' : dayData.net_pnl < 0 ? 'text-neg' : ''}>
                                        {fmt(dayData.net_pnl, true)}
                                    </strong>
                                </div>
                                <div className="day-stat-box">
                                    <span>Return Harian</span>
                                    <strong className={dayData.daily_return_percent > 0 ? 'text-pos' : dayData.daily_return_percent < 0 ? 'text-neg' : ''}>
                                        {fmtPct(dayData.daily_return_percent)}
                                    </strong>
                                </div>
                                <div className="day-stat-box">
                                    <span>Equity Awal Hari</span>
                                    <strong>{fmt(dayData.start_equity)}</strong>
                                </div>
                                <div className="day-stat-box">
                                    <span>Equity Akhir Hari</span>
                                    <strong>{fmt(dayData.end_equity)}</strong>
                                </div>
                            </div>

                            <div className="day-trades-list">
                                {dayData.trades.map((t) => (
                                    <div className="day-trade-item" key={t.id}>
                                        <div className="day-trade-top">
                                            <div>
                                                <strong className="mono">{formatExnessSymbol(t.symbol, accountType)}</strong>{' '}
                                                <span className={`side-badge ${t.direction.toLowerCase()}`}>{t.direction}</span>{' '}
                                                <span className="mono text-muted" style={{ fontSize: 11 }}>{Number(t.lots).toFixed(2)} lot</span>
                                            </div>
                                            <strong className={`mono ${t.net_pnl > 0 ? 'text-pos' : t.net_pnl < 0 ? 'text-neg' : ''}`}>
                                                {fmt(t.net_pnl, true)}
                                            </strong>
                                        </div>
                                        <div className="day-trade-sub">
                                            <span className="mono">
                                                {fmtPrice(t.entry_price, t.price_decimals)} &rarr; {fmtPrice(t.exit_price, t.price_decimals)} ({t.pips > 0 ? '+' : ''}{t.pips}p)
                                            </span>
                                            <span>{t.r_multiple !== null ? `${t.r_multiple > 0 ? '+' : ''}${t.r_multiple}R` : t.setup_name}</span>
                                        </div>
                                        {t.notes && <div className="day-trade-note">{t.notes}</div>}
                                        <div className="action-btns mt-6">
                                            <button type="button" className="row-btn" onClick={() => onViewTrade && onViewTrade(t)}>
                                                {t.screenshot_url ? 'Detail & Bukti' : 'Detail'}
                                            </button>
                                            <button type="button" className="row-btn" onClick={() => onEditTrade(t)}>Edit</button>
                                            <button type="button" className="row-btn del" onClick={() => onDeleteTrade(t)}>Hapus</button>
                                        </div>
                                        {t.screenshot_url && (
                                            <div className="day-trade-thumb" onClick={() => onViewTrade && onViewTrade(t)} title="Klik untuk melihat screenshot penuh">
                                                <img src={t.screenshot_url} alt="Bukti chart" />
                                                <span><ImageIcon size={12} /> Bukti Chart</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {/* Daily Psychology Journal Form (saved to MySQL daily_journals) */}
                    <form className="journal-box" onSubmit={handleSaveJournal}>
                        <div className="journal-box-title">Evaluasi &amp; Psikologi Harian</div>
                        <div className="form-group">
                            <select value={mood} onChange={(e) => setMood(e.target.value)}>
                                {MOODS.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <textarea
                                rows={2}
                                placeholder="Ringkasan sesi trading hari ini..."
                                value={summaryNote}
                                onChange={(e) => setSummaryNote(e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <input
                                type="text"
                                placeholder="Pelajaran utama hari ini..."
                                value={lessonLearned}
                                onChange={(e) => setLessonLearned(e.target.value)}
                            />
                        </div>
                        <button type="submit" className="btn btn-ghost btn-sm" disabled={savingJournal}>
                            <Save size={14} />
                            {savingJournal ? 'Menyimpan...' : 'Simpan Jurnal Harian'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
