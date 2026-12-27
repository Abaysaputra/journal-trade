import { getExnessRule } from './exness';

export const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function round(val, decimals = 2) {
    const f = Math.pow(10, decimals);
    return Math.round((Number(val || 0) + Number.EPSILON) * f) / f;
}

/**
 * Safely parse numeric inputs (supports dot decimal and replaces single comma decimal like "2650,50").
 */
export function parseDecimalInput(raw) {
    if (raw === null || raw === undefined || raw === '') return NaN;
    if (typeof raw === 'number') return raw;
    let s = String(raw).trim().replace(/\s+/g, '');
    // If both comma and dot exist (e.g. "2,650.50"), strip commas as thousands separator
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            // Indonesian style "2.650,50" -> "2650.50"
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            // US style "2,650.50" -> "2650.50"
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        // Single comma decimal "2650,50" -> "2650.50"
        s = s.replace(',', '.');
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
}

export function fmtMoney(v, currency = 'USD', showSign = false) {
    const num = Number(v) || 0;
    const isUsc = String(currency || 'USD').toUpperCase() === 'USC';
    const abs = Math.abs(num).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    if (isUsc) {
        if (num > 0.0001) return `${showSign ? '+' : ''}${abs} USC`;
        if (num < -0.0001) return `-${abs} USC`;
        return '0.00 USC';
    }
    if (num > 0.0001) return (showSign ? '+$' : '$') + abs;
    if (num < -0.0001) return '-$' + abs;
    return '$0.00';
}

export function fmtUSD(v, showSign = false, currency = 'USD') {
    return fmtMoney(v, currency, showSign);
}

export function fmtCompactUSD(v, showSign = false, currency = 'USD') {
    const num = Number(v) || 0;
    const isUsc = String(currency || 'USD').toUpperCase() === 'USC';
    const abs = Math.abs(num);
    let txt;
    if (abs >= 10000) txt = (abs / 1000).toFixed(1) + 'k';
    else {
        txt = abs.toLocaleString('en-US', {
            minimumFractionDigits: abs >= 100 ? 0 : 2,
            maximumFractionDigits: abs >= 100 ? 0 : 2,
        });
    }
    if (isUsc) {
        if (num > 0.0001) return `${showSign ? '+' : ''}${txt}¢`;
        if (num < -0.0001) return `-${txt}¢`;
        return '0¢';
    }
    if (num > 0.0001) return (showSign ? '+$' : '$') + txt;
    if (num < -0.0001) return '-$' + txt;
    return '$0';
}

export function fmtPct(v, showSign = true) {
    const num = Number(v) || 0;
    const sign = showSign && num > 0 ? '+' : '';
    return `${sign}${num.toFixed(2)}%`;
}

export function fmtPrice(v, decimals = 5) {
    if (v === null || v === undefined || v === '') return '—';
    return Number(v).toFixed(decimals);
}

export function formatDateKey(dateObj) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
}

export function detectSession(dateTimeStr) {
    if (!dateTimeStr) return 'London';
    const d = new Date(dateTimeStr);
    if (isNaN(d.getTime())) return 'London';
    const utcHour = d.getUTCHours();
    if (utcHour >= 12 && utcHour < 16) return 'London-NY Overlap';
    if (utcHour >= 7 && utcHour < 12) return 'London';
    if (utcHour >= 16 && utcHour < 21) return 'New York';
    return 'Asian';
}

/**
 * Mirrors App\Services\ForexCalculatorService + ExnessRuleService for live preview inside React Trade Modal.
 */
export function calculateTradePreview(instrumentSpec, input, account) {
    const spec = instrumentSpec || {
        symbol: 'XAUUSD',
        contract_size: 100,
        pip_size: 0.1,
        price_decimals: 3,
        quote_currency: 'USD',
        base_is_usd: false,
        default_quote_to_usd: 1,
    };

    const rule = getExnessRule(account?.account_type);
    const currency = String(account?.currency || rule.defaultCurrency || 'USD').toUpperCase();
    const currentEquity = Number(account?.current_equity ?? account?.initial_balance ?? 1000);

    const dir = String(input.direction || 'BUY').toUpperCase() === 'SELL' ? -1 : 1;
    const lots = Math.max(0, parseDecimalInput(input.lots) || 0);
    const entry = parseDecimalInput(input.entry_price) || 0;
    const exit = parseDecimalInput(input.exit_price) || 0;
    const slParsed = parseDecimalInput(input.stop_loss);
    const tpParsed = parseDecimalInput(input.take_profit);
    const sl = !isNaN(slParsed) && slParsed > 0 ? slParsed : null;
    const tp = !isNaN(tpParsed) && tpParsed > 0 ? tpParsed : null;
    const commission = Math.abs(parseDecimalInput(input.commission) || 0);
    const swap = parseDecimalInput(input.swap) || 0;

    let quoteToUsd = 1;
    const quote = String(spec.quote_currency || 'USD').toUpperCase();
    if (quote !== 'USD') {
        const custom = parseDecimalInput(input.conversion_rate) || 0;
        if (custom > 0) {
            quoteToUsd = quote === 'JPY' && custom > 10 ? 1 / custom : custom;
        } else if (spec.base_is_usd && (exit > 0 || entry > 0)) {
            quoteToUsd = 1 / (exit || entry);
        } else {
            quoteToUsd = Number(spec.default_quote_to_usd) || 1;
        }
    }

    const pipSize = Number(spec.pip_size) || 0.0001;
    const baseContractSize = Number(spec.contract_size) || 100000;
    const contractMultiplier = rule.contractMultiplier;
    const currencyScale = currency === 'USC' ? 100 : 1;
    const effectiveContractSize = baseContractSize * contractMultiplier;

    const priceDiff = (exit - entry) * dir;
    const pips = pipSize > 0 ? priceDiff / pipSize : 0;

    const pipValuePerLot = pipSize * effectiveContractSize * quoteToUsd * currencyScale;
    const pipValue = pipValuePerLot * lots;

    let grossPnl = priceDiff * effectiveContractSize * lots * quoteToUsd * currencyScale;
    let netPnl = grossPnl - commission + swap;

    const manualVal = parseDecimalInput(input.manual_pnl);
    if (input.use_manual_pnl && !isNaN(manualVal)) {
        netPnl = manualVal;
        grossPnl = netPnl + commission - swap;
    }

    let riskPips = null;
    let riskAmount = null;
    let rMultiple = null;
    let plannedRR = null;

    if (sl !== null && entry > 0 && pipSize > 0) {
        riskPips = Math.abs(entry - sl) / pipSize;
        riskAmount = riskPips * pipValue;
        if (riskAmount > 0.0001) {
            rMultiple = netPnl / riskAmount;
        }
        if (tp !== null && riskPips > 0) {
            plannedRR = (Math.abs(tp - entry) / pipSize) / riskPips;
        }
    }

    const roiPercent = currentEquity > 0 ? (netPnl / currentEquity) * 100 : 0;
    let outcome = 'BE';
    if (netPnl > 0.005) outcome = 'WIN';
    else if (netPnl < -0.005) outcome = 'LOSS';

    // Smart decimal typo sanity warning
    let priceWarning = null;
    if (entry > 0 && exit > 0) {
        const ratio = Math.max(entry, exit) / Math.min(entry, exit);
        const isGold = spec.symbol === 'XAUUSD';
        const isForex = spec.category === 'FOREX_MAJOR' || spec.category === 'FOREX_CROSS';
        if (ratio > 1.35) {
            priceWarning = `Perbedaan harga Entry (${entry}) & Exit (${exit}) sangat ekstrem! Pastikan titik (.) digunakan untuk desimal, bukan pemisah ribuan.`;
        } else if (isForex && !spec.symbol.endsWith('JPY') && (entry > 20 || exit > 20)) {
            priceWarning = `Harga ${spec.symbol} biasanya di kisaran 0.5 – 2.5 (contoh: 1.08500). Periksa kembali tanda titik desimal Anda.`;
        } else if (isGold && (entry < 500 || entry > 15000 || exit < 500 || exit > 15000)) {
            priceWarning = `Harga XAUUSD (Emas) biasanya di kisaran 1500 – 5000 (contoh: 2650.50). Hindari titik ribuan seperti 2.650.`;
        }
    }

    return {
        spec,
        rule,
        currency,
        currencyScale,
        effectiveContractSize: round(effectiveContractSize, 4),
        priceDiff: round(priceDiff, spec.price_decimals || 5),
        pips: round(pips, 1),
        pipValue: round(pipValue, 4),
        pipValuePerLot: round(pipValuePerLot, 4),
        grossPnl: round(grossPnl, 2),
        commission: round(commission, 2),
        swap: round(swap, 2),
        netPnl: round(netPnl, 2),
        netPnlUsdEquivalent: currency === 'USC' ? round(netPnl / 100, 2) : round(netPnl, 2),
        riskPips: riskPips !== null ? round(riskPips, 1) : null,
        riskAmount: riskAmount !== null ? round(riskAmount, 2) : null,
        rMultiple: rMultiple !== null ? round(rMultiple, 2) : null,
        plannedRR: plannedRR !== null ? round(plannedRR, 2) : null,
        roiPercent: round(roiPercent, 2),
        outcome,
        priceWarning,
    };
}
