<?php

namespace App\Services;

use App\Models\Instrument;
use App\Models\TradingAccount;

class ForexCalculatorService
{
    public function __construct(private readonly ExnessRuleService $exness = new ExnessRuleService())
    {
    }

    /**
     * Resolve quote-currency to USD conversion rate.
     */
    public function getQuoteToUsdRate(Instrument $instrument, float $exitPrice, ?float $customConversionRate = null): float
    {
        if (strtoupper($instrument->quote_currency) === 'USD') {
            return 1.0;
        }

        if ($customConversionRate !== null && $customConversionRate > 0) {
            if (strtoupper($instrument->quote_currency) === 'JPY' && $customConversionRate > 10) {
                return 1.0 / $customConversionRate;
            }
            return $customConversionRate;
        }

        if ($instrument->base_is_usd && $exitPrice > 0) {
            return 1.0 / $exitPrice;
        }

        return $instrument->default_quote_to_usd > 0 ? (float) $instrument->default_quote_to_usd : 1.0;
    }

    /**
     * Calculate professional Forex & Gold closed-trade metrics using official Exness rules.
     */
    public function calculate(Instrument $instrument, array $input, ?TradingAccount $account = null): array
    {
        $direction = strtoupper((string) ($input['direction'] ?? 'BUY')) === 'SELL' ? -1 : 1;
        $lots = max(0.0, (float) ($input['lots'] ?? 0));
        $entry = (float) ($input['entry_price'] ?? 0);
        $exit = (float) ($input['exit_price'] ?? 0);
        $sl = isset($input['stop_loss']) && $input['stop_loss'] !== '' && $input['stop_loss'] !== null
            ? (float) $input['stop_loss']
            : null;
        $tp = isset($input['take_profit']) && $input['take_profit'] !== '' && $input['take_profit'] !== null
            ? (float) $input['take_profit']
            : null;

        $commission = abs((float) ($input['commission'] ?? 0));
        $swap = (float) ($input['swap'] ?? 0);
        $customRate = isset($input['conversion_rate']) && $input['conversion_rate'] !== '' && $input['conversion_rate'] !== null
            ? (float) $input['conversion_rate']
            : null;

        $pipSize = (float) $instrument->pip_size;
        $baseContractSize = (float) $instrument->contract_size;

        // Apply Exness account contract multiplier (1.0 for Standard/Pro/Raw/Zero, 0.01 for Standard Cent)
        // and account currency scale (1.0 for USD, 100.0 for USC cents)
        $contractMultiplier = $this->exness->getContractMultiplier($account);
        $currencyScale = $this->exness->getCurrencyScale($account);
        $effectiveContractSize = $baseContractSize * $contractMultiplier;

        $priceDiff = ($exit - $entry) * $direction;
        $pips = $pipSize > 0 ? ($priceDiff / $pipSize) : 0.0;

        $quoteToUsd = $this->getQuoteToUsdRate($instrument, $exit > 0 ? $exit : $entry, $customRate);

        // Pip value in account currency (USD or USC)
        $pipValuePerLot = $pipSize * $effectiveContractSize * $quoteToUsd * $currencyScale;
        $pipValue = $pipValuePerLot * $lots;

        $grossPnl = $priceDiff * $effectiveContractSize * $lots * $quoteToUsd * $currencyScale;
        $netPnl = $grossPnl - $commission + $swap;

        $useManual = filter_var($input['use_manual_pnl'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($useManual && isset($input['manual_pnl']) && $input['manual_pnl'] !== '' && is_numeric($input['manual_pnl'])) {
            $netPnl = (float) $input['manual_pnl'];
            $grossPnl = $netPnl + $commission - $swap;
        }

        $riskPips = null;
        $riskAmount = null;
        $rMultiple = null;
        $plannedRR = null;

        if ($sl !== null && $sl > 0 && $entry > 0 && $pipSize > 0) {
            $riskPips = abs($entry - $sl) / $pipSize;
            $riskAmount = $riskPips * $pipValue;

            if ($riskAmount > 0.0001) {
                $rMultiple = $netPnl / $riskAmount;
            }

            if ($tp !== null && $tp > 0 && $riskPips > 0) {
                $rewardPips = abs($tp - $entry) / $pipSize;
                $plannedRR = $rewardPips / $riskPips;
            }
        }

        $outcome = 'BE';
        if ($netPnl > 0.005) {
            $outcome = 'WIN';
        } elseif ($netPnl < -0.005) {
            $outcome = 'LOSS';
        }

        return [
            'commission' => round($commission, 2),
            'swap' => round($swap, 2),
            'pips' => round($pips, 2),
            'gross_pnl' => round($grossPnl, 2),
            'net_pnl' => round($netPnl, 2),
            'risk_pips' => $riskPips !== null ? round($riskPips, 2) : null,
            'risk_amount' => $riskAmount !== null ? round($riskAmount, 2) : null,
            'r_multiple' => $rMultiple !== null ? round($rMultiple, 2) : null,
            'planned_rr' => $plannedRR !== null ? round($plannedRR, 2) : null,
            'outcome' => $outcome,
            'pip_value' => round($pipValue, 4),
            'pip_value_per_lot' => round($pipValuePerLot, 4),
            'effective_contract_size' => round($effectiveContractSize, 4),
        ];
    }
}
