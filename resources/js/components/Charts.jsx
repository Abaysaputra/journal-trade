import React, { useEffect, useRef, useState } from 'react';
import { fmtMoney } from '../utils/forex';

function getThemeColors(theme) {
    const isLight = theme === 'light';
    return {
        grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.06)',
        baseline: isLight ? 'rgba(15, 23, 42, 0.25)' : 'rgba(255, 255, 255, 0.22)',
        text: isLight ? '#64748b' : '#71717a',
        green: '#10b981',
        greenFillTop: isLight ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.28)',
        greenFillBottom: 'rgba(16, 185, 129, 0.0)',
        red: '#ef4444',
        redFillTop: isLight ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.28)',
        redFillBottom: 'rgba(239, 68, 68, 0.0)',
        crosshair: isLight ? 'rgba(15, 23, 42, 0.3)' : 'rgba(255, 255, 255, 0.28)',
        pointBg: isLight ? '#ffffff' : '#09090b',
    };
}

function fmtCompactAxis(v, currency = 'USD') {
    const num = Number(v) || 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    const isUsc = String(currency || 'USD').toUpperCase() === 'USC';
    const pre = isUsc ? '' : '$';
    const suf = isUsc ? '¢' : '';
    if (abs >= 1000000) return `${sign}${pre}${(abs / 1000000).toFixed(1)}M${suf}`;
    if (abs >= 10000) return `${sign}${pre}${(abs / 1000).toFixed(1)}k${suf}`;
    if (abs >= 1000) return `${sign}${pre}${(abs / 1000).toFixed(2)}k${suf}`;
    return `${sign}${pre}${abs.toFixed(0)}${suf}`;
}

export function EquityCurveChart({ data = [], initialBalance = 10000, mode = 'equity', theme = 'dark', currency = 'USD' }) {
    const canvasRef = useRef(null);
    const pointsRef = useRef([]);
    const [hover, setHover] = useState(null);
    const [tick, setTick] = useState(0);

    useEffect(() => {
        const onResize = () => setTick((t) => t + 1);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !canvas.parentElement) return;

        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement.getBoundingClientRect();
        const width = Math.max(260, Math.floor(rect.width));
        const height = Math.max(180, Math.floor(rect.height));
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const colors = getThemeColors(theme);

        if (!data.length) {
            ctx.fillStyle = colors.text;
            ctx.font = '13px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Belum ada data posisi close untuk ditampilkan', width / 2, height / 2);
            pointsRef.current = [];
            return;
        }

        const pad = { top: 18, right: 16, bottom: 28, left: 62 };
        const plotW = width - pad.left - pad.right;
        const plotH = height - pad.top - pad.bottom;

        const values = data.map((pt) => {
            if (mode === 'pnl') return pt.cum_pnl;
            if (mode === 'drawdown') return -Math.abs(pt.drawdown_percent);
            return pt.equity;
        });

        const baselineVal = mode === 'equity' ? Number(initialBalance || 0) : 0;
        let minVal = Math.min(...values, baselineVal);
        let maxVal = Math.max(...values, baselineVal);

        if (Math.abs(maxVal - minVal) < 0.001) {
            const delta = mode === 'drawdown' ? 2 : Math.max(100, Math.abs(baselineVal) * 0.02);
            minVal -= delta;
            maxVal += delta;
        } else {
            const margin = (maxVal - minVal) * 0.12;
            minVal -= margin;
            maxVal += mode === 'drawdown' ? 0 : margin;
        }

        const getX = (i) => (data.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW);
        const getY = (val) => pad.top + ((maxVal - val) / (maxVal - minVal)) * plotH;

        ctx.font = '11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';

        for (let i = 0; i <= 4; i++) {
            const val = minVal + ((maxVal - minVal) * i) / 4;
            const y = getY(val);
            ctx.strokeStyle = colors.grid;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pad.left, y);
            ctx.lineTo(width - pad.right, y);
            ctx.stroke();

            ctx.fillStyle = colors.text;
            ctx.fillText(mode === 'drawdown' ? `${val.toFixed(1)}%` : fmtCompactAxis(val, currency), pad.left - 8, y);
        }

        const baseY = getY(baselineVal);
        if (baseY >= pad.top && baseY <= height - pad.bottom) {
            ctx.save();
            ctx.strokeStyle = colors.baseline;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(pad.left, baseY);
            ctx.lineTo(width - pad.right, baseY);
            ctx.stroke();
            ctx.restore();
        }

        const pts = data.map((raw, i) => ({ x: getX(i), y: getY(values[i]), val: values[i], raw }));
        pointsRef.current = pts;

        const isNeg = mode === 'drawdown' ? true : values[values.length - 1] < baselineVal;
        const strokeColor = isNeg ? colors.red : colors.green;

        const grad = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
        if (isNeg) {
            grad.addColorStop(0, mode === 'drawdown' ? colors.redFillBottom : colors.redFillTop);
            grad.addColorStop(1, mode === 'drawdown' ? colors.redFillTop : colors.redFillBottom);
        } else {
            grad.addColorStop(0, colors.greenFillTop);
            grad.addColorStop(1, colors.greenFillBottom);
        }

        if (pts.length > 1) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
            const floorY = mode === 'drawdown' ? pad.top : height - pad.bottom;
            ctx.lineTo(pts[pts.length - 1].x, floorY);
            ctx.lineTo(pts[0].x, floorY);
            ctx.closePath();
            ctx.fillStyle = grad;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 2.2;
            ctx.lineJoin = 'round';
            ctx.stroke();
        }

        ctx.fillStyle = colors.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const maxLabels = Math.min(6, pts.length);
        const step = maxLabels === 1 ? 1 : (pts.length - 1) / (maxLabels - 1);
        for (let i = 0; i < maxLabels; i++) {
            const idx = Math.round(i * step);
            const pt = pts[idx];
            if (!pt) continue;
            const lbl = idx === 0 ? 'Start' : (pt.raw.date ? pt.raw.date.slice(5) : pt.raw.label);
            ctx.fillText(lbl, pt.x, height - pad.bottom + 8);
        }

        if (pts.length <= 32) {
            pts.forEach((pt, idx) => {
                if (hover && hover.idx === idx) return;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
                ctx.fillStyle = colors.pointBg;
                ctx.fill();
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 1.6;
                ctx.stroke();
            });
        }

        if (hover && pts[hover.idx]) {
            const hp = pts[hover.idx];
            ctx.save();
            ctx.strokeStyle = colors.crosshair;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(hp.x, pad.top);
            ctx.lineTo(hp.x, height - pad.bottom);
            ctx.stroke();
            ctx.restore();

            ctx.beginPath();
            ctx.arc(hp.x, hp.y, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = strokeColor;
            ctx.fill();
            ctx.strokeStyle = colors.pointBg;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }, [data, initialBalance, mode, theme, currency, hover, tick]);

    const handleMouseMove = (e) => {
        const pts = pointsRef.current;
        if (!pts.length || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        let closest = 0;
        let minDist = Infinity;
        for (let i = 0; i < pts.length; i++) {
            const d = Math.abs(pts[i].x - mx);
            if (d < minDist) {
                minDist = d;
                closest = i;
            }
        }
        const pt = pts[closest];
        let left = pt.x + 14;
        if (left + 195 > rect.width - 8) left = pt.x - 208;
        if (left < 8) left = 8;
        const top = Math.max(8, Math.min(rect.height - 108, pt.y - 45));
        setHover({ idx: closest, pt: pt.raw, left, top });
    };

    return (
        <div className="chart-box chart-box-lg">
            <canvas
                ref={canvasRef}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHover(null)}
            />
            {hover && (
                <div className="chart-tooltip visible" style={{ left: hover.left, top: hover.top }}>
                    <div className="tt-title">
                        {hover.pt.label === 'Start'
                            ? 'Saldo Awal Portfolio'
                            : `${hover.pt.label} · ${hover.pt.symbol} ${hover.pt.direction || ''} (${hover.pt.date})`}
                    </div>
                    <div className="tt-row"><span>Total Equity</span><strong>{fmtMoney(hover.pt.equity, currency)}</strong></div>
                    <div className="tt-row">
                        <span>Kumulatif P&amp;L</span>
                        <strong className={hover.pt.cum_pnl >= 0 ? 'pos' : 'neg'}>{fmtMoney(hover.pt.cum_pnl, currency, true)}</strong>
                    </div>
                    {hover.pt.label !== 'Start' && (
                        <div className="tt-row">
                            <span>P&amp;L Trade</span>
                            <strong className={hover.pt.trade_pnl >= 0 ? 'pos' : 'neg'}>{fmtMoney(hover.pt.trade_pnl, currency, true)}</strong>
                        </div>
                    )}
                    <div className="tt-row">
                        <span>Drawdown</span>
                        <strong className={hover.pt.drawdown_percent > 0 ? 'neg' : ''}>-{Number(hover.pt.drawdown_percent || 0).toFixed(2)}%</strong>
                    </div>
                </div>
            )}
        </div>
    );
}

export function DailyPnlBarChart({ data = [], theme = 'dark', currency = 'USD' }) {
    const canvasRef = useRef(null);
    const barsRef = useRef([]);
    const [hover, setHover] = useState(null);
    const [tick, setTick] = useState(0);

    const sliced = data.slice(-20);

    useEffect(() => {
        const onResize = () => setTick((t) => t + 1);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !canvas.parentElement) return;

        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement.getBoundingClientRect();
        const width = Math.max(260, Math.floor(rect.width));
        const height = Math.max(180, Math.floor(rect.height));
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const colors = getThemeColors(theme);

        if (!sliced.length) {
            ctx.fillStyle = colors.text;
            ctx.font = '13px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Belum ada P&L harian', width / 2, height / 2);
            barsRef.current = [];
            return;
        }

        const pad = { top: 18, right: 14, bottom: 28, left: 56 };
        const plotW = width - pad.left - pad.right;
        const plotH = height - pad.top - pad.bottom;

        const maxAbs = Math.max(...sliced.map((d) => Math.abs(d.net_pnl)), 50);
        const maxVal = maxAbs * 1.15;
        const minVal = -maxAbs * 1.15;
        const getY = (v) => pad.top + ((maxVal - v) / (maxVal - minVal)) * plotH;
        const zeroY = getY(0);

        ctx.font = '11px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        [-maxAbs, 0, maxAbs].forEach((val) => {
            const y = getY(val);
            ctx.strokeStyle = val === 0 ? colors.baseline : colors.grid;
            ctx.beginPath();
            ctx.moveTo(pad.left, y);
            ctx.lineTo(width - pad.right, y);
            ctx.stroke();
            ctx.fillStyle = colors.text;
            ctx.fillText(fmtCompactAxis(val, currency), pad.left - 8, y);
        });

        const slotW = plotW / sliced.length;
        const barW = Math.max(6, Math.min(28, slotW * 0.62));

        const bars = sliced.map((raw, i) => {
            const x = pad.left + i * slotW + (slotW - barW) / 2;
            const yVal = getY(raw.net_pnl);
            return { x, y: Math.min(zeroY, yVal), w: barW, h: Math.max(2, Math.abs(zeroY - yVal)), raw };
        });
        barsRef.current = bars;

        bars.forEach((b, i) => {
            ctx.fillStyle = b.raw.net_pnl >= 0 ? colors.green : colors.red;
            ctx.globalAlpha = hover && hover.idx !== i ? 0.55 : 0.92;
            const r = Math.min(4, b.w / 2, b.h / 2);
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, b.w, b.h, r);
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        ctx.fillStyle = colors.text;
        ctx.font = '10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const step = Math.max(1, Math.ceil(bars.length / 6));
        bars.forEach((b, i) => {
            if (i % step === 0 || i === bars.length - 1) {
                ctx.fillText(b.raw.date.slice(5), b.x + b.w / 2, height - pad.bottom + 8);
            }
        });
    }, [sliced, theme, currency, hover, tick]);

    const handleMouseMove = (e) => {
        const bars = barsRef.current;
        if (!bars.length || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        let idx = 0;
        let minDist = Infinity;
        for (let i = 0; i < bars.length; i++) {
            const dist = Math.abs(mx - (bars[i].x + bars[i].w / 2));
            if (dist < minDist) {
                minDist = dist;
                idx = i;
            }
        }
        const b = bars[idx];
        let left = b.x + b.w + 10;
        if (left + 190 > rect.width - 8) left = b.x - 198;
        if (left < 8) left = 8;
        const top = Math.max(8, Math.min(rect.height - 102, b.y));
        setHover({ idx, raw: b.raw, left, top });
    };

    return (
        <div className="chart-box chart-box-lg">
            <canvas
                ref={canvasRef}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHover(null)}
            />
            {hover && (
                <div className="chart-tooltip visible" style={{ left: hover.left, top: hover.top }}>
                    <div className="tt-title">{hover.raw.date}</div>
                    <div className="tt-row">
                        <span>P&amp;L Harian</span>
                        <strong className={hover.raw.net_pnl >= 0 ? 'pos' : 'neg'}>{fmtMoney(hover.raw.net_pnl, currency, true)}</strong>
                    </div>
                    <div className="tt-row"><span>Equity Akhir</span><strong>{fmtMoney(hover.raw.end_equity, currency)}</strong></div>
                    <div className="tt-row"><span>Total Trade</span><strong>{hover.raw.trade_count} ({hover.raw.wins}W / {hover.raw.losses}L)</strong></div>
                    <div className="tt-row"><span>Pips</span><strong>{hover.raw.pips > 0 ? '+' : ''}{hover.raw.pips} pips</strong></div>
                </div>
            )}
        </div>
    );
}
