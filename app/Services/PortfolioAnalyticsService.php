<?php

namespace App\Services;

use App\Models\DailyJournal;
use App\Models\TradingAccount;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class PortfolioAnalyticsService
{
    /**
     * Enrich every trade in the full account ledger chronologically with exact
     * equity_before, equity_after, drawdown, and roi_percent.
     */
    public function buildEnrichedLedger(TradingAccount $account): array
    {
        $trades = $account->trades()
            ->with(['instrument', 'setup'])
            ->orderBy('closed_at', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $runningEquity = (float) $account->initial_balance;
        $peakEquity = $runningEquity;
        $result = [];

        foreach ($trades as $idx => $trade) {
            $equityBefore = round($runningEquity, 2);
            $netPnl = (float) $trade->net_pnl;
            $equityAfter = round($equityBefore + $netPnl, 2);
            $runningEquity = $equityAfter;

            if ($equityAfter > $peakEquity) {
                $peakEquity = $equityAfter;
            }

            $ddDollar = round($peakEquity - $equityAfter, 2);
            $ddPercent = $peakEquity > 0 ? round(($ddDollar / $peakEquity) * 100, 2) : 0.0;
            $roiPercent = $equityBefore > 0 ? round(($netPnl / $equityBefore) * 100, 2) : 0.0;

            $result[] = [
                'id' => $trade->id,
                'trade_index' => $idx + 1,
                'trading_account_id' => $trade->trading_account_id,
                'instrument_id' => $trade->instrument_id,
                'symbol' => $trade->instrument?->symbol ?? 'UNKNOWN',
                'instrument_name' => $trade->instrument?->name ?? '',
                'instrument_category' => $trade->instrument?->category ?? 'CUSTOM',
                'price_decimals' => $trade->instrument?->price_decimals ?? 5,
                'trade_setup_id' => $trade->trade_setup_id,
                'setup_name' => $trade->setup?->name ?? 'Price Action',
                'setup_color' => $trade->setup?->color ?? '#10b981',
                'direction' => $trade->direction,
                'lots' => (float) $trade->lots,
                'entry_price' => (float) $trade->entry_price,
                'exit_price' => (float) $trade->exit_price,
                'stop_loss' => $trade->stop_loss !== null ? (float) $trade->stop_loss : null,
                'take_profit' => $trade->take_profit !== null ? (float) $trade->take_profit : null,
                'commission' => (float) $trade->commission,
                'swap' => (float) $trade->swap,
                'conversion_rate' => $trade->conversion_rate !== null ? (float) $trade->conversion_rate : null,
                'use_manual_pnl' => (bool) $trade->use_manual_pnl,
                'pips' => (float) $trade->pips,
                'gross_pnl' => (float) $trade->gross_pnl,
                'net_pnl' => $netPnl,
                'risk_pips' => $trade->risk_pips !== null ? (float) $trade->risk_pips : null,
                'risk_amount' => $trade->risk_amount !== null ? (float) $trade->risk_amount : null,
                'r_multiple' => $trade->r_multiple !== null ? (float) $trade->r_multiple : null,
                'planned_rr' => $trade->planned_rr !== null ? (float) $trade->planned_rr : null,
                'outcome' => $trade->outcome,
                'session' => $trade->session,
                'opened_at' => $trade->opened_at ? Carbon::parse($trade->opened_at)->format('Y-m-d\TH:i') : null,
                'closed_at' => Carbon::parse($trade->closed_at)->format('Y-m-d\TH:i'),
                'close_date' => Carbon::parse($trade->close_date)->format('Y-m-d'),
                'notes' => $trade->notes ?? '',
                'screenshot_path' => $trade->screenshot_path,
                'screenshot_url' => $trade->screenshot_path ? '/storage/' . ltrim($trade->screenshot_path, '/') : null,
                'equity_before' => $equityBefore,
                'equity_after' => $equityAfter,
                'peak_equity' => round($peakEquity, 2),
                'drawdown_dollar' => $ddDollar,
                'drawdown_percent' => $ddPercent,
                'roi_percent' => $roiPercent,
            ];
        }

        return $result;
    }

    /**
     * Filter enriched trades array by query parameters.
     */
    public function filterLedger(array $ledger, array $filters): array
    {
        $period = $filters['period'] ?? 'all';
        $instrument = $filters['instrument'] ?? 'all';
        $direction = $filters['direction'] ?? 'all';
        $search = trim(strtolower((string) ($filters['search'] ?? '')));

        $today = Carbon::today();

        return array_values(array_filter($ledger, function (array $t) use ($period, $instrument, $direction, $search, $today) {
            if ($period !== 'all') {
                $d = $t['close_date'] ?? '';
                if ($period === 'this_month' && substr($d, 0, 7) !== $today->format('Y-m')) {
                    return false;
                }
                if ($period === '7d' && $d < $today->copy()->subDays(7)->format('Y-m-d')) {
                    return false;
                }
                if ($period === '30d' && $d < $today->copy()->subDays(30)->format('Y-m-d')) {
                    return false;
                }
                if ($period === '90d' && $d < $today->copy()->subDays(90)->format('Y-m-d')) {
                    return false;
                }
            }

            if ($instrument !== 'all') {
                if ($instrument === 'GOLD_METALS' && $t['instrument_category'] !== 'GOLD_METALS') {
                    return false;
                } elseif ($instrument === 'INDICES' && $t['instrument_category'] !== 'INDICES') {
                    return false;
                } elseif ($instrument === 'CRYPTO' && $t['instrument_category'] !== 'CRYPTO') {
                    return false;
                } elseif ($instrument === 'FOREX_ONLY' && !in_array($t['instrument_category'], ['FOREX_MAJOR', 'FOREX_CROSS'], true)) {
                    return false;
                } elseif (!in_array($instrument, ['GOLD_METALS', 'INDICES', 'CRYPTO', 'FOREX_ONLY'], true) && $t['symbol'] !== $instrument) {
                    return false;
                }
            }

            if ($direction !== 'all' && $t['direction'] !== $direction) {
                return false;
            }

            if ($search !== '') {
                $haystack = strtolower(implode(' ', [
                    $t['symbol'],
                    $t['direction'],
                    $t['setup_name'],
                    $t['session'],
                    $t['notes'],
                    $t['close_date'],
                ]));
                if (!str_contains($haystack, $search)) {
                    return false;
                }
            }

            return true;
        }));
    }

    /**
     * Build Dashboard stats, equity curve, daily P&L series, and instrument breakdown.
     */
    public function computeDashboard(TradingAccount $account, array $filters = []): array
    {
        $fullLedger = $this->buildEnrichedLedger($account);
        $isFiltered = ($filters['period'] ?? 'all') !== 'all'
            || ($filters['instrument'] ?? 'all') !== 'all'
            || ($filters['direction'] ?? 'all') !== 'all';

        $trades = $isFiltered ? $this->filterLedger($fullLedger, $filters) : $fullLedger;

        $startBalance = ($isFiltered && count($trades) > 0)
            ? (float) $trades[0]['equity_before']
            : (float) $account->initial_balance;

        $totalTrades = count($trades);
        $netPnl = 0.0;
        $grossPnl = 0.0;
        $totalCommission = 0.0;
        $totalSwap = 0.0;
        $totalPips = 0.0;

        $wins = 0;
        $losses = 0;
        $breakevens = 0;
        $sumWins = 0.0;
        $sumLosses = 0.0;
        $rCount = 0;
        $rSum = 0.0;

        $runningEq = $startBalance;
        $peakEq = $startBalance;
        $maxDdDollar = 0.0;
        $maxDdPercent = 0.0;

        $equityCurve = [[
            'label' => 'Start',
            'date' => count($trades) > 0 ? $trades[0]['close_date'] : Carbon::today()->format('Y-m-d'),
            'equity' => round($startBalance, 2),
            'cum_pnl' => 0.0,
            'trade_pnl' => 0.0,
            'drawdown_dollar' => 0.0,
            'drawdown_percent' => 0.0,
            'symbol' => 'Modal Awal',
            'direction' => null,
        ]];

        foreach ($trades as $idx => $t) {
            $n = (float) $t['net_pnl'];
            $netPnl += $n;
            $grossPnl += (float) $t['gross_pnl'];
            $totalCommission += (float) $t['commission'];
            $totalSwap += (float) $t['swap'];
            $totalPips += (float) $t['pips'];

            if ($n > 0.005) {
                $wins++;
                $sumWins += $n;
            } elseif ($n < -0.005) {
                $losses++;
                $sumLosses += abs($n);
            } else {
                $breakevens++;
            }

            if ($t['r_multiple'] !== null) {
                $rCount++;
                $rSum += (float) $t['r_multiple'];
            }

            $runningEq = round($runningEq + $n, 2);
            if ($runningEq > $peakEq) {
                $peakEq = $runningEq;
            }
            $ddDollar = round($peakEq - $runningEq, 2);
            $ddPercent = $peakEq > 0 ? round(($ddDollar / $peakEq) * 100, 2) : 0.0;

            if ($ddDollar > $maxDdDollar) {
                $maxDdDollar = $ddDollar;
            }
            if ($ddPercent > $maxDdPercent) {
                $maxDdPercent = $ddPercent;
            }

            $equityCurve[] = [
                'label' => '#' . ($idx + 1),
                'date' => $t['close_date'],
                'equity' => $runningEq,
                'cum_pnl' => round($netPnl, 2),
                'trade_pnl' => round($n, 2),
                'drawdown_dollar' => $ddDollar,
                'drawdown_percent' => $ddPercent,
                'symbol' => $t['symbol'],
                'direction' => $t['direction'],
                'lots' => $t['lots'],
                'pips' => $t['pips'],
            ];
        }

        // Streak calculation
        $streakType = null;
        $streakCount = 0;
        for ($i = $totalTrades - 1; $i >= 0; $i--) {
            $o = $trades[$i]['outcome'];
            if ($o === 'BE') {
                continue;
            }
            if ($streakType === null) {
                $streakType = $o;
                $streakCount = 1;
            } elseif ($o === $streakType) {
                $streakCount++;
            } else {
                break;
            }
        }

        $currentEquity = round($startBalance + $netPnl, 2);
        $roiPercent = $startBalance > 0 ? round(($netPnl / $startBalance) * 100, 2) : 0.0;
        $decided = $wins + $losses;
        $winRate = $decided > 0 ? round(($wins / $decided) * 100, 1) : 0.0;
        $avgWin = $wins > 0 ? round($sumWins / $wins, 2) : 0.0;
        $avgLoss = $losses > 0 ? round($sumLosses / $losses, 2) : 0.0;
        $payoffRatio = $avgLoss > 0 ? round($avgWin / $avgLoss, 2) : ($avgWin > 0 ? null : 0.0);
        $profitFactor = $sumLosses > 0 ? round($sumWins / $sumLosses, 2) : ($sumWins > 0 ? null : 0.0);
        $expectancy = $totalTrades > 0 ? round($netPnl / $totalTrades, 2) : 0.0;
        $avgR = $rCount > 0 ? round($rSum / $rCount, 2) : null;

        $dailySeries = $this->buildDailySeries($trades, $startBalance);
        $byInstrument = $this->buildBreakdown($trades, 'symbol');
        $availableSymbols = array_values(array_unique(array_column($fullLedger, 'symbol')));
        sort($availableSymbols);

        $riskGuard = $this->computeDailyRiskStatus($account, $fullLedger);

        return [
            'kpis' => [
                'initial_balance' => round($startBalance, 2),
                'current_equity' => $currentEquity,
                'high_water_mark' => round($peakEq, 2),
                'net_pnl' => round($netPnl, 2),
                'gross_pnl' => round($grossPnl, 2),
                'total_commission' => round($totalCommission, 2),
                'total_swap' => round($totalSwap, 2),
                'total_pips' => round($totalPips, 1),
                'roi_percent' => $roiPercent,
                'total_trades' => $totalTrades,
                'wins' => $wins,
                'losses' => $losses,
                'breakevens' => $breakevens,
                'win_rate' => $winRate,
                'avg_win' => $avgWin,
                'avg_loss' => $avgLoss,
                'payoff_ratio' => $payoffRatio,
                'profit_factor' => $profitFactor,
                'expectancy' => $expectancy,
                'avg_r' => $avgR,
                'max_drawdown_dollar' => round($maxDdDollar, 2),
                'max_drawdown_percent' => round($maxDdPercent, 2),
                'streak_type' => $streakType,
                'streak_count' => $streakCount,
            ],
            'equity_curve' => $equityCurve,
            'daily_series' => $dailySeries,
            'by_instrument' => $byInstrument,
            'recent_trades' => array_slice(array_reverse($trades), 0, 6),
            'available_symbols' => $availableSymbols,
            'risk_guard' => $riskGuard,
        ];
    }

    /**
     * Evaluate daily SL count and equity drawdown limits to detect Over-Trade.
     */
    public function computeDailyRiskStatus(TradingAccount $account, array $fullLedger, ?string $targetDate = null): array
    {
        $date = $targetDate ?: Carbon::today()->format('Y-m-d');

        // Determine starting equity for target date
        $startEquity = (float) $account->initial_balance;
        $dayTrades = [];
        foreach ($fullLedger as $t) {
            if ($t['close_date'] < $date) {
                $startEquity = (float) $t['equity_after'];
            } elseif ($t['close_date'] === $date) {
                $dayTrades[] = $t;
            }
        }

        if (count($dayTrades) > 0 && isset($dayTrades[0]['equity_before'])) {
            $startEquity = (float) $dayTrades[0]['equity_before'];
        }

        $dailyNetPnl = 0.0;
        $dailyLosses = 0;
        $dailyWins = 0;
        $dailyGrossLossSum = 0.0;

        foreach ($dayTrades as $t) {
            $pnl = (float) $t['net_pnl'];
            $dailyNetPnl += $pnl;
            if ($t['outcome'] === 'LOSS') {
                $dailyLosses++;
                $dailyGrossLossSum += abs($pnl);
            } elseif ($t['outcome'] === 'WIN') {
                $dailyWins++;
            }
        }

        $consecutiveLosses = 0;
        for ($i = count($dayTrades) - 1; $i >= 0; $i--) {
            if ($dayTrades[$i]['outcome'] === 'LOSS') {
                $consecutiveLosses++;
            } elseif ($dayTrades[$i]['outcome'] === 'WIN') {
                break;
            }
        }

        $dailyNetPnl = round($dailyNetPnl, 2);
        $currentEquity = round($startEquity + $dailyNetPnl, 2);
        $dailyLossAmount = $dailyNetPnl < 0 ? round(abs($dailyNetPnl), 2) : 0.0;
        $dailyLossPercent = $startEquity > 0 ? round(($dailyLossAmount / $startEquity) * 100, 2) : 0.0;

        $maxDailyLosses = max(0, (int) ($account->max_daily_losses ?? 3));
        $maxDailyLossPercent = max(0.0, (float) ($account->max_daily_loss_percent ?? 3.0));
        $maxDailyLossAmountCustom = ($account->max_daily_loss_amount !== null && (float) $account->max_daily_loss_amount > 0)
            ? round((float) $account->max_daily_loss_amount, 2)
            : null;

        $percentLimitAmount = $maxDailyLossPercent > 0
            ? round($startEquity * ($maxDailyLossPercent / 100.0), 2)
            : 0.0;

        $effectiveMaxLossAmount = $maxDailyLossAmountCustom !== null
            ? $maxDailyLossAmountCustom
            : $percentLimitAmount;

        $remainingLossBudget = $effectiveMaxLossAmount > 0
            ? round(max(0.0, $effectiveMaxLossAmount - $dailyLossAmount), 2)
            : 0.0;

        $lossBudgetUsedPct = $effectiveMaxLossAmount > 0
            ? round(min(999.0, ($dailyLossAmount / $effectiveMaxLossAmount) * 100.0), 1)
            : 0.0;

        $slBreached = $maxDailyLosses > 0 && $dailyLosses >= $maxDailyLosses;
        $equityLossBreached = $effectiveMaxLossAmount > 0 && $dailyLossAmount >= $effectiveMaxLossAmount;
        $isOvertrade = $slBreached || $equityLossBreached;

        $reasons = [];
        if ($slBreached) {
            $reasons[] = "Sudah terkena {$dailyLosses}x SL hari ini (batas maksimum: {$maxDailyLosses}x SL/hari).";
        }
        if ($equityLossBreached) {
            $isUsc = strtoupper((string) $account->currency) === 'USC';
            $fmtLoss = $isUsc ? number_format($dailyLossAmount, 2) . ' USC' : '$' . number_format($dailyLossAmount, 2);
            $fmtMax = $isUsc ? number_format($effectiveMaxLossAmount, 2) . ' USC' : '$' . number_format($effectiveMaxLossAmount, 2);
            $reasons[] = "Minus saldo harian -{$fmtLoss}"
                . " (-{$dailyLossPercent}%) mencapai batas maksimum -{$fmtMax}"
                . ($maxDailyLossAmountCustom === null ? " (-{$maxDailyLossPercent}%)" : '') . '.';
        }

        $status = 'SAFE';
        if ($isOvertrade) {
            $status = 'OVERTRADE';
        } elseif (
            ($lossBudgetUsedPct >= 70.0 && $dailyLossAmount > 0)
            || ($maxDailyLosses > 1 && $dailyLosses === $maxDailyLosses - 1)
        ) {
            $status = 'WARNING';
        }

        return [
            'date' => $date,
            'start_equity' => round($startEquity, 2),
            'current_equity' => $currentEquity,
            'daily_trades' => count($dayTrades),
            'daily_wins' => $dailyWins,
            'daily_losses' => $dailyLosses,
            'consecutive_losses' => $consecutiveLosses,
            'daily_net_pnl' => $dailyNetPnl,
            'daily_loss_amount' => $dailyLossAmount,
            'daily_gross_loss_sum' => round($dailyGrossLossSum, 2),
            'daily_loss_percent' => $dailyLossPercent,
            'max_daily_losses' => $maxDailyLosses,
            'max_daily_loss_percent' => $maxDailyLossPercent,
            'max_daily_loss_amount' => $maxDailyLossAmountCustom,
            'effective_max_loss_amount' => $effectiveMaxLossAmount,
            'remaining_loss_budget' => $remainingLossBudget,
            'loss_budget_used_percent' => $lossBudgetUsedPct,
            'sl_breached' => $slBreached,
            'equity_loss_breached' => $equityLossBreached,
            'is_overtrade' => $isOvertrade,
            'status' => $status,
            'reasons' => $reasons,
        ];
    }

    /**
     * Group trades by close_date with accurate start_equity and end_equity.
     */
    public function buildDailySeries(array $trades, float $startingBalance): array
    {
        $map = [];
        foreach ($trades as $t) {
            $date = $t['close_date'];
            if (!isset($map[$date])) {
                $map[$date] = [
                    'date' => $date,
                    'trades' => [],
                    'trade_count' => 0,
                    'wins' => 0,
                    'losses' => 0,
                    'breakevens' => 0,
                    'net_pnl' => 0.0,
                    'gross_pnl' => 0.0,
                    'pips' => 0.0,
                    'start_equity' => 0.0,
                    'end_equity' => 0.0,
                    'daily_return_percent' => 0.0,
                ];
            }

            $map[$date]['trades'][] = $t;
            $map[$date]['trade_count']++;
            $map[$date]['net_pnl'] = round($map[$date]['net_pnl'] + (float) $t['net_pnl'], 2);
            $map[$date]['gross_pnl'] = round($map[$date]['gross_pnl'] + (float) $t['gross_pnl'], 2);
            $map[$date]['pips'] = round($map[$date]['pips'] + (float) $t['pips'], 1);

            if ($t['outcome'] === 'WIN') {
                $map[$date]['wins']++;
            } elseif ($t['outcome'] === 'LOSS') {
                $map[$date]['losses']++;
            } else {
                $map[$date]['breakevens']++;
            }
        }

        ksort($map);
        $running = $startingBalance;
        $series = [];

        foreach ($map as $entry) {
            $first = $entry['trades'][0];
            $last = $entry['trades'][count($entry['trades']) - 1];
            $entry['start_equity'] = isset($first['equity_before']) ? (float) $first['equity_before'] : round($running, 2);
            $entry['end_equity'] = isset($last['equity_after']) ? (float) $last['equity_after'] : round($running + $entry['net_pnl'], 2);
            $running = $entry['end_equity'];
            $entry['daily_return_percent'] = $entry['start_equity'] > 0
                ? round(($entry['net_pnl'] / $entry['start_equity']) * 100, 2)
                : 0.0;
            $series[] = $entry;
        }

        return $series;
    }

    /**
     * Build Deltalytix-style Monthly Calendar Matrix with Weekly Summaries & Daily Journals.
     */
    public function buildCalendarMonth(TradingAccount $account, int $year, int $month): array
    {
        $fullLedger = $this->buildEnrichedLedger($account);
        $dailyList = $this->buildDailySeries($fullLedger, (float) $account->initial_balance);

        $dailyByDate = [];
        foreach ($dailyList as $d) {
            $dailyByDate[$d['date']] = $d;
        }

        // Load daily journals for this month range
        $firstOfMonth = Carbon::createFromDate($year, $month, 1)->startOfDay();
        $lastOfMonth = $firstOfMonth->copy()->endOfMonth()->startOfDay();
        $monthPrefix = $firstOfMonth->format('Y-m');

        $journalsByDate = DailyJournal::where('trading_account_id', $account->id)
            ->whereBetween('journal_date', [
                $firstOfMonth->copy()->subDays(7)->format('Y-m-d'),
                $lastOfMonth->copy()->addDays(7)->format('Y-m-d'),
            ])
            ->get()
            ->keyBy(fn ($j) => Carbon::parse($j->journal_date)->format('Y-m-d'));

        // Equity before month starts
        $equityBeforeMonth = (float) $account->initial_balance;
        foreach ($dailyList as $d) {
            if ($d['date'] < "{$monthPrefix}-01") {
                $equityBeforeMonth = (float) $d['end_equity'];
            } else {
                break;
            }
        }

        // Grid Mon..Sun
        $startOffset = ($firstOfMonth->dayOfWeekIso - 1);
        $gridStart = $firstOfMonth->copy()->subDays($startOffset);

        $endOffset = 7 - $lastOfMonth->dayOfWeekIso;
        $gridEnd = $lastOfMonth->copy()->addDays($endOffset);

        $todayStr = Carbon::today()->format('Y-m-d');
        $cursor = $gridStart->copy();
        $weeks = [];
        $weekIdx = 1;
        $latestEquity = $equityBeforeMonth;

        $monthNetPnl = 0.0;
        $monthTrades = 0;
        $monthPips = 0.0;
        $winDays = 0;
        $lossDays = 0;
        $beDays = 0;
        $bestDay = null;
        $worstDay = null;

        while ($cursor->lte($gridEnd)) {
            $days = [];
            $weekNetPnl = 0.0;
            $weekTrades = 0;
            $weekTradingDays = 0;
            $weekEndEquity = $latestEquity;

            for ($i = 0; $i < 7; $i++) {
                $key = $cursor->format('Y-m-d');
                $inMonth = ((int) $cursor->month === $month);
                $data = $dailyByDate[$key] ?? null;
                $journal = $journalsByDate->get($key);

                if ($data) {
                    $latestEquity = (float) $data['end_equity'];
                    $weekEndEquity = $latestEquity;
                }

                if ($inMonth && $data) {
                    $weekNetPnl = round($weekNetPnl + (float) $data['net_pnl'], 2);
                    $weekTrades += (int) $data['trade_count'];
                    $weekTradingDays++;

                    $monthNetPnl = round($monthNetPnl + (float) $data['net_pnl'], 2);
                    $monthTrades += (int) $data['trade_count'];
                    $monthPips = round($monthPips + (float) $data['pips'], 1);

                    if ($data['net_pnl'] > 0.005) {
                        $winDays++;
                    } elseif ($data['net_pnl'] < -0.005) {
                        $lossDays++;
                    } else {
                        $beDays++;
                    }

                    if ($bestDay === null || $data['net_pnl'] > $bestDay['net_pnl']) {
                        $bestDay = [
                            'date' => $data['date'],
                            'net_pnl' => $data['net_pnl'],
                            'trade_count' => $data['trade_count'],
                        ];
                    }
                    if ($worstDay === null || $data['net_pnl'] < $worstDay['net_pnl']) {
                        $worstDay = [
                            'date' => $data['date'],
                            'net_pnl' => $data['net_pnl'],
                            'trade_count' => $data['trade_count'],
                        ];
                    }
                }

                $dayRisk = $data ? $this->computeDailyRiskStatus($account, $fullLedger, $key) : null;

                $days[] = [
                    'date' => $key,
                    'day_num' => (int) $cursor->day,
                    'in_month' => $inMonth,
                    'is_today' => $key === $todayStr,
                    'is_overtrade' => $dayRisk ? (bool) $dayRisk['is_overtrade'] : false,
                    'data' => $data,
                    'journal' => $journal ? [
                        'id' => $journal->id,
                        'mood' => $journal->mood,
                        'summary_note' => $journal->summary_note,
                        'lesson_learned' => $journal->lesson_learned,
                    ] : null,
                ];

                $cursor->addDay();
            }

            $weeks[] = [
                'week_number' => $weekIdx++,
                'days' => $days,
                'summary' => [
                    'net_pnl' => $weekNetPnl,
                    'trades' => $weekTrades,
                    'trading_days' => $weekTradingDays,
                    'end_equity' => round($weekEndEquity, 2),
                ],
            ];
        }

        $monthEndEquity = round($equityBeforeMonth + $monthNetPnl, 2);
        $monthRoi = $equityBeforeMonth > 0 ? round(($monthNetPnl / $equityBeforeMonth) * 100, 2) : 0.0;

        return [
            'year' => $year,
            'month' => $month,
            'weeks' => $weeks,
            'summary' => [
                'start_equity' => round($equityBeforeMonth, 2),
                'end_equity' => $monthEndEquity,
                'net_pnl' => round($monthNetPnl, 2),
                'roi_percent' => $monthRoi,
                'total_trades' => $monthTrades,
                'total_pips' => round($monthPips, 1),
                'win_days' => $winDays,
                'loss_days' => $lossDays,
                'be_days' => $beDays,
                'best_day' => $bestDay,
                'worst_day' => $worstDay,
            ],
        ];
    }

    private function buildBreakdown(array $trades, string $field): array
    {
        $map = [];
        foreach ($trades as $t) {
            $key = (string) ($t[$field] ?? 'Lainnya');
            if (!isset($map[$key])) {
                $map[$key] = [
                    'key' => $key,
                    'category' => $t['instrument_category'] ?? 'CUSTOM',
                    'trades' => 0,
                    'wins' => 0,
                    'losses' => 0,
                    'net_pnl' => 0.0,
                    'pips' => 0.0,
                    'lots' => 0.0,
                ];
            }
            $map[$key]['trades']++;
            if ($t['outcome'] === 'WIN') {
                $map[$key]['wins']++;
            } elseif ($t['outcome'] === 'LOSS') {
                $map[$key]['losses']++;
            }
            $map[$key]['net_pnl'] = round($map[$key]['net_pnl'] + (float) $t['net_pnl'], 2);
            $map[$key]['pips'] = round($map[$key]['pips'] + (float) $t['pips'], 1);
            $map[$key]['lots'] = round($map[$key]['lots'] + (float) $t['lots'], 2);
        }

        $list = array_values(array_map(function ($g) {
            $decided = $g['wins'] + $g['losses'];
            $g['win_rate'] = $decided > 0 ? round(($g['wins'] / $decided) * 100, 1) : 0.0;
            return $g;
        }, $map));

        usort($list, fn ($a, $b) => $b['net_pnl'] <=> $a['net_pnl']);
        return $list;
    }
}
