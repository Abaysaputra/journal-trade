export const EXNESS_ACCOUNT_TYPES = {
    STANDARD: {
        code: 'STANDARD',
        label: 'Exness Standard',
        shortLabel: 'Standard',
        suffix: 'm',
        contractMultiplier: 1.0,
        defaultCurrency: 'USD',
        defaultCommissionPerLot: 0.0,
        spreadInfo: 'Spread mulai 0.2 pip · Komisi $0 (Bebas Komisi)',
        contractInfo: '1.00 Lot = 100 oz Gold / 100,000 Forex (0.01 Lot = 1 oz Gold)',
        minDeposit: 'Min. deposit $10',
    },
    STANDARD_CENT: {
        code: 'STANDARD_CENT',
        label: 'Exness Standard Cent',
        shortLabel: 'Standard Cent',
        suffix: 'c',
        contractMultiplier: 0.01,
        defaultCurrency: 'USC',
        defaultCommissionPerLot: 0.0,
        spreadInfo: 'Spread mulai 0.3 pip · Komisi $0 (Bebas Komisi)',
        contractInfo: '1.00 Cent Lot = 0.01 Std Lot (1 oz Gold / 1,000 Forex)',
        minDeposit: 'Min. deposit $10 (1 USD = 100 USC)',
    },
    PRO: {
        code: 'PRO',
        label: 'Exness Pro',
        shortLabel: 'Pro',
        suffix: '',
        contractMultiplier: 1.0,
        defaultCurrency: 'USD',
        defaultCommissionPerLot: 0.0,
        spreadInfo: 'Spread mulai 0.1 pip · Komisi $0 (Bebas Komisi)',
        contractInfo: '1.00 Lot = 100 oz Gold / 100,000 Forex',
        minDeposit: 'Min. deposit $200',
    },
    RAW_SPREAD: {
        code: 'RAW_SPREAD',
        label: 'Exness Raw Spread',
        shortLabel: 'Raw Spread',
        suffix: '',
        contractMultiplier: 1.0,
        defaultCurrency: 'USD',
        defaultCommissionPerLot: 7.0,
        spreadInfo: 'Spread mulai 0.0 pip · Komisi $3.50/side ($7.00/lot round-turn)',
        contractInfo: '1.00 Lot = 100 oz Gold / 100,000 Forex',
        minDeposit: 'Min. deposit $200',
    },
    ZERO: {
        code: 'ZERO',
        label: 'Exness Zero',
        shortLabel: 'Zero',
        suffix: '',
        contractMultiplier: 1.0,
        defaultCurrency: 'USD',
        defaultCommissionPerLot: 7.0,
        spreadInfo: 'Spread 0.0 pip (95% hari) · Komisi XAUUSD $5.50/side ($11/lot), Forex $3.50/side',
        contractInfo: '1.00 Lot = 100 oz Gold / 100,000 Forex',
        minDeposit: 'Min. deposit $200',
    },
};

export const EXNESS_ACCOUNT_LIST = Object.values(EXNESS_ACCOUNT_TYPES);

export function getExnessRule(accountType) {
    const key = String(accountType || 'STANDARD').toUpperCase();
    return EXNESS_ACCOUNT_TYPES[key] || EXNESS_ACCOUNT_TYPES.STANDARD;
}

export function getExnessCommissionPerLot(account, instrument) {
    const type = String(account?.account_type || 'STANDARD').toUpperCase();
    if (type === 'STANDARD' || type === 'STANDARD_CENT' || type === 'PRO') {
        return 0;
    }
    if (type === 'ZERO' && instrument && instrument.zero_commission_per_lot !== undefined && instrument.zero_commission_per_lot !== null) {
        return Number(instrument.zero_commission_per_lot) || 7;
    }
    if (account && Number(account.default_commission_per_lot) > 0) {
        return Number(account.default_commission_per_lot);
    }
    return getExnessRule(type).defaultCommissionPerLot;
}

export function formatExnessSymbol(symbol, accountType) {
    const rule = getExnessRule(accountType);
    if (!symbol) return '';
    return rule.suffix ? `${symbol}${rule.suffix}` : symbol;
}

export function normalizeExnessSymbol(raw) {
    let clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if ((clean.length === 7 || clean.length === 6) && (clean.endsWith('M') || clean.endsWith('C'))) {
        const base = clean.slice(0, -1);
        if (['USTEC', 'US30', 'US500'].includes(base) || clean.length === 7) {
            clean = base;
        }
    }
    if (clean === 'GOLD' || clean === 'GOLDUSD' || clean === 'XAU') return 'XAUUSD';
    if (clean === 'SILVER' || clean === 'XAG') return 'XAGUSD';
    if (['NAS100', 'NASDAQ', 'US100', 'USTEC100'].includes(clean)) return 'USTEC';
    if (clean === 'BTC' || clean === 'BITCOIN') return 'BTCUSD';
    return clean || 'XAUUSD';
}

export function getInstrumentBadge(category, symbol = '') {
    if (category === 'GOLD_METALS' || symbol.startsWith('XAU') || symbol.startsWith('XAG')) {
        return { label: 'GOLD', cls: 'gold' };
    }
    if (category === 'INDICES' || symbol === 'USTEC') {
        return { label: 'IDX', cls: 'idx' };
    }
    if (category === 'CRYPTO' || symbol === 'BTCUSD') {
        return { label: 'CRYPTO', cls: 'crypto' };
    }
    return { label: 'FX', cls: 'fx' };
}

export function getInstrumentUnitLabel(category, symbol = '') {
    if (symbol === 'XAUUSD' || symbol === 'XAGUSD') return 'oz';
    if (symbol === 'BTCUSD') return 'BTC';
    if (category === 'INDICES') return 'kontrak';
    if (category === 'CRYPTO') return 'koin';
    return 'unit';
}
