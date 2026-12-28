<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Instrument;
use App\Models\Trade;
use App\Models\TradeSetup;
use App\Models\TradingAccount;
use App\Services\ExnessRuleService;
use App\Services\ForexCalculatorService;
use App\Services\PortfolioAnalyticsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TradeController extends Controller
{
    public function __construct(
        private readonly ForexCalculatorService $calculator,
        private readonly PortfolioAnalyticsService $analytics,
        private readonly ExnessRuleService $exness,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $account = $request->filled('account_id')
            ? TradingAccount::where('user_id', $userId)->findOrFail($request->integer('account_id'))
            : TradingAccount::where('user_id', $userId)->orderBy('id')->firstOrFail();

        $ledger = $this->analytics->buildEnrichedLedger($account);
        $filtered = $this->analytics->filterLedger($ledger, [
            'period' => $request->query('period', 'all'),
            'instrument' => $request->query('instrument', 'all'),
            'direction' => $request->query('direction', 'all'),
            'search' => $request->query('search', ''),
        ]);

        return response()->json([
            'account_id' => $account->id,
            'trades' => array_reverse($filtered), // newest first
            'total_count' => count($ledger),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateTrade($request);
        $account = TradingAccount::where('user_id', $request->user()->id)->findOrFail($validated['trading_account_id']);
        $instrument = $this->resolveInstrument($validated);
        $setupId = $this->resolveSetupId($validated, $account->user_id);

        $calc = $this->calculator->calculate($instrument, $validated, $account);
        $closedAt = Carbon::parse($validated['closed_at']);
        $openedAt = !empty($validated['opened_at']) ? Carbon::parse($validated['opened_at']) : $closedAt;

        $screenshotPath = null;
        if ($request->hasFile('screenshot')) {
            $screenshotPath = $request->file('screenshot')->store('trade-screenshots', 'public');
        }

        $trade = Trade::create([
            'trading_account_id' => $validated['trading_account_id'],
            'instrument_id' => $instrument->id,
            'trade_setup_id' => $setupId,
            'direction' => $validated['direction'],
            'lots' => $validated['lots'],
            'entry_price' => $validated['entry_price'],
            'exit_price' => $validated['exit_price'],
            'stop_loss' => $validated['stop_loss'] ?? null,
            'take_profit' => $validated['take_profit'] ?? null,
            'commission' => $calc['commission'],
            'swap' => $calc['swap'],
            'conversion_rate' => $validated['conversion_rate'] ?? null,
            'use_manual_pnl' => (bool) ($validated['use_manual_pnl'] ?? false),
            'pips' => $calc['pips'],
            'gross_pnl' => $calc['gross_pnl'],
            'net_pnl' => $calc['net_pnl'],
            'risk_pips' => $calc['risk_pips'],
            'risk_amount' => $calc['risk_amount'],
            'r_multiple' => $calc['r_multiple'],
            'planned_rr' => $calc['planned_rr'],
            'outcome' => $calc['outcome'],
            'session' => $validated['session'] ?? 'London',
            'opened_at' => $openedAt,
            'closed_at' => $closedAt,
            'close_date' => $closedAt->format('Y-m-d'),
            'notes' => $validated['notes'] ?? null,
            'screenshot_path' => $screenshotPath,
        ]);

        $ledger = $this->analytics->buildEnrichedLedger($account);
        $riskGuard = $this->analytics->computeDailyRiskStatus($account, $ledger, $closedAt->format('Y-m-d'));

        return response()->json([
            'trade' => $trade->load(['instrument', 'setup']),
            'risk_guard' => $riskGuard,
            'message' => "Posisi {$instrument->symbol} berhasil disimpan.",
        ], 201);
    }

    public function update(Request $request, Trade $trade): JsonResponse
    {
        abort_unless($trade->tradingAccount?->user_id === $request->user()->id, 403);
        $validated = $this->validateTrade($request);
        $account = TradingAccount::where('user_id', $request->user()->id)->findOrFail($validated['trading_account_id']);
        $instrument = $this->resolveInstrument($validated);
        $setupId = $this->resolveSetupId($validated, $account->user_id);

        $calc = $this->calculator->calculate($instrument, $validated, $account);
        $closedAt = Carbon::parse($validated['closed_at']);
        $openedAt = !empty($validated['opened_at']) ? Carbon::parse($validated['opened_at']) : $closedAt;

        $screenshotPath = $trade->screenshot_path;
        if ($request->boolean('remove_screenshot') && $screenshotPath) {
            Storage::disk('public')->delete($screenshotPath);
            $screenshotPath = null;
        }
        if ($request->hasFile('screenshot')) {
            if ($screenshotPath) {
                Storage::disk('public')->delete($screenshotPath);
            }
            $screenshotPath = $request->file('screenshot')->store('trade-screenshots', 'public');
        }

        $trade->update([
            'trading_account_id' => $validated['trading_account_id'],
            'instrument_id' => $instrument->id,
            'trade_setup_id' => $setupId,
            'direction' => $validated['direction'],
            'lots' => $validated['lots'],
            'entry_price' => $validated['entry_price'],
            'exit_price' => $validated['exit_price'],
            'stop_loss' => $validated['stop_loss'] ?? null,
            'take_profit' => $validated['take_profit'] ?? null,
            'commission' => $calc['commission'],
            'swap' => $calc['swap'],
            'conversion_rate' => $validated['conversion_rate'] ?? null,
            'use_manual_pnl' => (bool) ($validated['use_manual_pnl'] ?? false),
            'pips' => $calc['pips'],
            'gross_pnl' => $calc['gross_pnl'],
            'net_pnl' => $calc['net_pnl'],
            'risk_pips' => $calc['risk_pips'],
            'risk_amount' => $calc['risk_amount'],
            'r_multiple' => $calc['r_multiple'],
            'planned_rr' => $calc['planned_rr'],
            'outcome' => $calc['outcome'],
            'session' => $validated['session'] ?? 'London',
            'opened_at' => $openedAt,
            'closed_at' => $closedAt,
            'close_date' => $closedAt->format('Y-m-d'),
            'notes' => $validated['notes'] ?? null,
            'screenshot_path' => $screenshotPath,
        ]);

        $ledger = $this->analytics->buildEnrichedLedger($account);
        $riskGuard = $this->analytics->computeDailyRiskStatus($account, $ledger, $closedAt->format('Y-m-d'));

        return response()->json([
            'trade' => $trade->fresh()->load(['instrument', 'setup']),
            'risk_guard' => $riskGuard,
            'message' => "Posisi {$instrument->symbol} berhasil diperbarui.",
        ]);
    }

    public function destroy(Request $request, Trade $trade): JsonResponse
    {
        abort_unless($trade->tradingAccount?->user_id === $request->user()->id, 403);
        if ($trade->screenshot_path) {
            Storage::disk('public')->delete($trade->screenshot_path);
        }
        $trade->delete();

        return response()->json([
            'deleted' => true,
            'message' => 'Posisi berhasil dihapus.',
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $userId = $request->user()->id;
        $account = $request->filled('account_id')
            ? TradingAccount::where('user_id', $userId)->findOrFail($request->integer('account_id'))
            : TradingAccount::where('user_id', $userId)->orderBy('id')->firstOrFail();

        $ledger = $this->analytics->buildEnrichedLedger($account);
        $cur = strtoupper((string) ($account->currency ?: 'USD'));
        $filename = 'AbayFx-' . str($account->name)->slug() . '-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($ledger, $cur) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Close Date', 'Close Time', 'Symbol', 'Direction', 'Lots',
                'Entry Price', 'Exit Price', 'Stop Loss', 'Take Profit',
                'Pips', "Gross PnL ({$cur})", "Commission ({$cur})", "Swap ({$cur})", "Net PnL ({$cur})",
                "Risk ({$cur})", 'R-Multiple', "Equity After ({$cur})", 'Session', 'Setup', 'Notes',
            ]);
            foreach ($ledger as $t) {
                fputcsv($out, [
                    $t['close_date'],
                    $t['closed_at'],
                    $t['symbol'],
                    $t['direction'],
                    $t['lots'],
                    $t['entry_price'],
                    $t['exit_price'],
                    $t['stop_loss'],
                    $t['take_profit'],
                    $t['pips'],
                    $t['gross_pnl'],
                    $t['commission'],
                    $t['swap'],
                    $t['net_pnl'],
                    $t['risk_amount'],
                    $t['r_multiple'],
                    $t['equity_after'],
                    $t['session'],
                    $t['setup_name'],
                    $t['notes'],
                ]);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function validateTrade(Request $request): array
    {
        return $request->validate([
            'trading_account_id' => ['required', 'exists:trading_accounts,id'],
            'instrument_id' => ['nullable', 'required_without:custom_symbol', 'exists:instruments,id'],
            'custom_symbol' => ['nullable', 'required_without:instrument_id', 'string', 'max:20'],
            'trade_setup_id' => ['nullable', 'exists:trade_setups,id'],
            'setup_name' => ['nullable', 'string', 'max:80'],
            'direction' => ['required', 'in:BUY,SELL'],
            'lots' => ['required', 'numeric', 'min:0.01'],
            'entry_price' => ['required', 'numeric', 'gt:0'],
            'exit_price' => ['required', 'numeric', 'gt:0'],
            'stop_loss' => ['nullable', 'numeric', 'gt:0'],
            'take_profit' => ['nullable', 'numeric', 'gt:0'],
            'commission' => ['nullable', 'numeric', 'min:0'],
            'swap' => ['nullable', 'numeric'],
            'conversion_rate' => ['nullable', 'numeric', 'gt:0'],
            'use_manual_pnl' => ['nullable', 'boolean'],
            'manual_pnl' => ['nullable', 'numeric'],
            'session' => ['nullable', 'in:Asian,London,London-NY Overlap,New York'],
            'opened_at' => ['nullable', 'date'],
            'closed_at' => ['required', 'date'],
            'notes' => ['nullable', 'string'],
            'screenshot' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_screenshot' => ['nullable', 'boolean'],
        ]);
    }

    private function resolveInstrument(array $validated): Instrument
    {
        if (!empty($validated['instrument_id'])) {
            return Instrument::findOrFail($validated['instrument_id']);
        }

        $symbol = $this->exness->normalizeSymbol((string) ($validated['custom_symbol'] ?? 'XAUUSD'));
        $isJpy = str_ends_with($symbol, 'JPY');
        $isGold = str_starts_with($symbol, 'XAU');
        $isSilver = str_starts_with($symbol, 'XAG');
        $quote = strlen($symbol) >= 6 ? substr($symbol, 3, 3) : 'USD';

        return Instrument::firstOrCreate(
            ['symbol' => $symbol],
            [
                'name' => $symbol,
                'category' => ($isGold || $isSilver) ? 'GOLD_METALS' : 'CUSTOM',
                'contract_size' => $isGold ? 100 : ($isSilver ? 5000 : 100000),
                'pip_size' => $isGold ? 0.1 : (($isJpy || $isSilver) ? 0.01 : 0.0001),
                'price_decimals' => ($isGold || $isJpy || $isSilver) ? 3 : 5,
                'quote_currency' => $quote,
                'base_is_usd' => str_starts_with($symbol, 'USD'),
                'default_quote_to_usd' => $quote === 'USD' ? 1.0 : ($isJpy ? 0.006452 : 1.0),
                'zero_commission_per_lot' => $isGold ? 11.0 : 7.0,
            ]
        );
    }

    private function resolveSetupId(array $validated, ?int $userId = null): ?int
    {
        if (!empty($validated['trade_setup_id'])) {
            return (int) $validated['trade_setup_id'];
        }

        $name = trim((string) ($validated['setup_name'] ?? ''));
        if ($name === '') {
            return null;
        }

        $setup = TradeSetup::firstOrCreate(
            ['name' => $name],
            ['user_id' => $userId, 'color' => '#10b981']
        );

        return $setup->id;
    }
}
