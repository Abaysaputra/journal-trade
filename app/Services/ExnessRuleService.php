<?php

namespace App\Services;

use App\Models\Instrument;
use App\Models\TradingAccount;

class ExnessRuleService
{
    public const ACCOUNT_TYPES = [
        'STANDARD' => [
            'code' => 'STANDARD',
            'label' => 'Exness Standard',
            'short_label' => 'Standard',
            'symbol_suffix' => 'm',
            'contract_multiplier' => 1.0,
            'default_currency' => 'USD',
            'default_commission_per_lot' => 0.00,
            'spread_info' => 'Mulai 0.2 pip · Bebas Komisi ($0)',
            'min_deposit_info' => 'Min. deposit $10 · Cocok untuk semua trader',
        ],
        'STANDARD_CENT' => [
            'code' => 'STANDARD_CENT',
            'label' => 'Exness Standard Cent',
            'short_label' => 'Standard Cent',
            'symbol_suffix' => 'c',
            'contract_multiplier' => 0.01, // 1 cent lot = 0.01 standard lot (1 oz Gold / 1,000 Forex)
            'default_currency' => 'USC',
            'default_commission_per_lot' => 0.00,
            'spread_info' => 'Mulai 0.3 pip · Bebas Komisi ($0) · 1 Cent Lot = 0.01 Std Lot',
            'min_deposit_info' => 'Min. deposit $10 · Saldo dalam USC (1 USD = 100 USC) atau USD',
        ],
        'PRO' => [
            'code' => 'PRO',
            'label' => 'Exness Pro',
            'short_label' => 'Pro',
            'symbol_suffix' => '',
            'contract_multiplier' => 1.0,
            'default_currency' => 'USD',
            'default_commission_per_lot' => 0.00,
            'spread_info' => 'Mulai 0.1 pip · Bebas Komisi ($0) · Eksekusi Instan/Market',
            'min_deposit_info' => 'Min. deposit $200 · Spread ketat tanpa komisi',
        ],
        'RAW_SPREAD' => [
            'code' => 'RAW_SPREAD',
            'label' => 'Exness Raw Spread',
            'short_label' => 'Raw Spread',
            'symbol_suffix' => '',
            'contract_multiplier' => 1.0,
            'default_currency' => 'USD',
            'default_commission_per_lot' => 7.00, // $3.50 per side = $7.00 round-turn
            'spread_info' => 'Mulai 0.0 pip · Komisi $3.50/side ($7.00/lot round-turn)',
            'min_deposit_info' => 'Min. deposit $200 · Cocok untuk scalper & EA',
        ],
        'ZERO' => [
            'code' => 'ZERO',
            'label' => 'Exness Zero',
            'short_label' => 'Zero',
            'symbol_suffix' => '',
            'contract_multiplier' => 1.0,
            'default_currency' => 'USD',
            'default_commission_per_lot' => 7.00, // XAUUSD = $11.00 ($5.50/side), Major FX = $7.00
            'spread_info' => '0.0 pip (95% hari) · Komisi XAUUSD $5.50/side ($11/lot)',
            'min_deposit_info' => 'Min. deposit $200 · Spread 0 di 30 instrumen utama',
        ],
    ];

    public function getAllAccountTypes(): array
    {
        return array_values(self::ACCOUNT_TYPES);
    }

    public function getRule(string $accountType): array
    {
        $key = strtoupper($accountType);
        return self::ACCOUNT_TYPES[$key] ?? self::ACCOUNT_TYPES['STANDARD'];
    }

    /**
     * Effective contract multiplier based on Exness account type:
     * Standard / Pro / Raw Spread / Zero = 1.0
     * Standard Cent = 0.01 (1 cent lot = 0.01 standard lot)
     */
    public function getContractMultiplier(?TradingAccount $account): float
    {
        if (!$account) {
            return 1.0;
        }
        $rule = $this->getRule($account->account_type);
        return (float) $rule['contract_multiplier'];
    }

    /**
     * Currency scale relative to USD:
     * USD = 1.0, USC (US Cents on Standard Cent) = 100.0
     */
    public function getCurrencyScale(?TradingAccount $account): float
    {
        if ($account && strtoupper((string) $account->currency) === 'USC') {
            return 100.0;
        }
        return 1.0;
    }

    /**
     * Round-turn commission per 1.00 lot according to Exness account rules.
     */
    public function getCommissionPerLot(?TradingAccount $account, ?Instrument $instrument = null): float
    {
        if (!$account) {
            return 0.0;
        }

        $type = strtoupper((string) $account->account_type);

        if (in_array($type, ['STANDARD', 'STANDARD_CENT', 'PRO'], true)) {
            return 0.0;
        }

        if ($type === 'ZERO' && $instrument && $instrument->zero_commission_per_lot !== null) {
            return (float) $instrument->zero_commission_per_lot;
        }

        if ($account->default_commission_per_lot > 0) {
            return (float) $account->default_commission_per_lot;
        }

        return (float) $this->getRule($type)['default_commission_per_lot'];
    }

    /**
     * Normalize Exness suffixed or alias symbols (e.g., XAUUSDm -> XAUUSD, GOLD -> XAUUSD).
     */
    public function normalizeSymbol(string $raw): string
    {
        $clean = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $raw));
        // Strip Exness trailing 'M' or 'C' suffix (e.g., XAUUSDM, EURUSDC, USTECM, BTCUSDM)
        if ((strlen($clean) === 7 || strlen($clean) === 6) && in_array(substr($clean, -1), ['M', 'C'], true)) {
            $base = substr($clean, 0, -1);
            if (in_array($base, ['USTEC', 'US30', 'US500'], true) || strlen($clean) === 7) {
                $clean = $base;
            }
        }
        if (in_array($clean, ['GOLD', 'GOLDUSD', 'XAU'], true)) {
            return 'XAUUSD';
        }
        if (in_array($clean, ['SILVER', 'XAG'], true)) {
            return 'XAGUSD';
        }
        if (in_array($clean, ['NAS100', 'NASDAQ', 'US100', 'USTEC100'], true)) {
            return 'USTEC';
        }
        if (in_array($clean, ['BTC', 'BITCOIN'], true)) {
            return 'BTCUSD';
        }
        return $clean ?: 'XAUUSD';
    }
}
