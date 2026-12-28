<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Instrument;
use App\Models\TradeSetup;
use App\Models\TradingAccount;
use App\Models\User;
use App\Services\ExnessRuleService;
use App\Services\PortfolioAnalyticsService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class AccountController extends Controller
{
    public function __construct(
        private readonly ExnessRuleService $exness,
        private readonly PortfolioAnalyticsService $analytics,
    ) {
    }

    /**
     * Initial bootstrap payload for React app: accounts, instruments, setups, Exness rules.
     */
    public function bootstrap(Request $request): JsonResponse
    {
        $user = $request->user();
        $accounts = $this->ensureDefaultAccountAndFetch($user);
        $instruments = Instrument::orderByRaw("FIELD(category, 'GOLD_METALS', 'INDICES', 'CRYPTO', 'FOREX_MAJOR', 'FOREX_CROSS', 'CUSTOM')")
            ->orderBy('id')
            ->get();
        $setups = TradeSetup::where(function ($q) use ($user) {
            $q->whereNull('user_id')->orWhere('user_id', $user->id);
        })->orderBy('id')->get();

        return response()->json([
            'accounts' => $accounts,
            'instruments' => $instruments,
            'setups' => $setups,
            'exness_account_types' => $this->exness->getAllAccountTypes(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'accounts' => $this->ensureDefaultAccountAndFetch($request->user()),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'broker' => ['nullable', 'string', 'max:120'],
            'account_type' => ['required', 'in:STANDARD,STANDARD_CENT,PRO,RAW_SPREAD,ZERO'],
            'currency' => ['nullable', 'in:USD,USC'],
            'initial_balance' => ['required', 'numeric', 'min:1'],
            'default_commission_per_lot' => ['nullable', 'numeric', 'min:0'],
            'risk_target_percent' => ['nullable', 'numeric', 'min:0.1', 'max:100'],
            'max_daily_losses' => ['nullable', 'integer', 'min:1', 'max:50'],
            'max_daily_loss_percent' => ['nullable', 'numeric', 'min:0.1', 'max:100'],
            'max_daily_loss_amount' => ['nullable', 'numeric', 'min:0'],
        ]);

        $user = $request->user();
        $rule = $this->exness->getRule($validated['account_type']);

        $currency = $validated['currency'] ?? $rule['default_currency'];
        if ($validated['account_type'] !== 'STANDARD_CENT') {
            $currency = 'USD';
        }

        $account = TradingAccount::create([
            'user_id' => $user->id,
            'name' => $validated['name'],
            'broker' => $validated['broker'] ?: 'Exness',
            'account_type' => $validated['account_type'],
            'currency' => $currency,
            'initial_balance' => $validated['initial_balance'],
            'default_commission_per_lot' => $validated['default_commission_per_lot'] ?? $rule['default_commission_per_lot'],
            'risk_target_percent' => $validated['risk_target_percent'] ?? 1.0,
            'max_daily_losses' => $validated['max_daily_losses'] ?? 3,
            'max_daily_loss_percent' => $validated['max_daily_loss_percent'] ?? 3.0,
            'max_daily_loss_amount' => isset($validated['max_daily_loss_amount']) && $validated['max_daily_loss_amount'] > 0
                ? $validated['max_daily_loss_amount']
                : null,
            'is_active' => true,
        ]);

        return response()->json([
            'account' => $this->formatAccountSummary($account),
        ], 201);
    }

    public function update(Request $request, TradingAccount $account): JsonResponse
    {
        abort_unless($account->user_id === $request->user()->id, 403);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'broker' => ['nullable', 'string', 'max:120'],
            'account_type' => ['required', 'in:STANDARD,STANDARD_CENT,PRO,RAW_SPREAD,ZERO'],
            'currency' => ['nullable', 'in:USD,USC'],
            'initial_balance' => ['required', 'numeric', 'min:1'],
            'default_commission_per_lot' => ['nullable', 'numeric', 'min:0'],
            'risk_target_percent' => ['nullable', 'numeric', 'min:0.1', 'max:100'],
            'max_daily_losses' => ['nullable', 'integer', 'min:1', 'max:50'],
            'max_daily_loss_percent' => ['nullable', 'numeric', 'min:0.1', 'max:100'],
            'max_daily_loss_amount' => ['nullable', 'numeric', 'min:0'],
        ]);

        $rule = $this->exness->getRule($validated['account_type']);
        $currency = $validated['currency'] ?? $rule['default_currency'];
        if ($validated['account_type'] !== 'STANDARD_CENT') {
            $currency = 'USD';
        }

        $account->update([
            'name' => $validated['name'],
            'broker' => $validated['broker'] ?: 'Exness',
            'account_type' => $validated['account_type'],
            'currency' => $currency,
            'initial_balance' => $validated['initial_balance'],
            'default_commission_per_lot' => $validated['default_commission_per_lot'] ?? $rule['default_commission_per_lot'],
            'risk_target_percent' => $validated['risk_target_percent'] ?? $account->risk_target_percent,
            'max_daily_losses' => $validated['max_daily_losses'] ?? $account->max_daily_losses ?? 3,
            'max_daily_loss_percent' => $validated['max_daily_loss_percent'] ?? $account->max_daily_loss_percent ?? 3.0,
            'max_daily_loss_amount' => array_key_exists('max_daily_loss_amount', $validated)
                ? (($validated['max_daily_loss_amount'] !== null && (float) $validated['max_daily_loss_amount'] > 0) ? $validated['max_daily_loss_amount'] : null)
                : $account->max_daily_loss_amount,
        ]);

        return response()->json([
            'account' => $this->formatAccountSummary($account->fresh()),
        ]);
    }

    public function destroy(Request $request, TradingAccount $account): JsonResponse
    {
        abort_unless($account->user_id === $request->user()->id, 403);
        if (TradingAccount::where('user_id', $request->user()->id)->count() <= 1) {
            return response()->json([
                'message' => 'Minimal harus ada 1 portofolio aktif.',
            ], 422);
        }

        $this->deleteAccountScreenshots($account);
        $account->delete();

        return response()->json(['deleted' => true]);
    }

    public function seedDemo(Request $request, TradingAccount $account): JsonResponse
    {
        abort_unless($account->user_id === $request->user()->id, 403);
        $this->deleteAccountScreenshots($account);
        $account->trades()->delete();
        $account->dailyJournals()->delete();

        $instruments = Instrument::all()->keyBy('symbol')->all();
        $setups = TradeSetup::all()->keyBy('name')->all();

        if (empty($instruments)) {
            (new DatabaseSeeder())->run();
            $instruments = Instrument::all()->keyBy('symbol')->all();
            $setups = TradeSetup::all()->keyBy('name')->all();
        }

        DatabaseSeeder::seedSampleTrades($account, $instruments, $setups);

        return response()->json([
            'message' => 'Data contoh Forex & Gold (aturan Exness) berhasil dimuat.',
            'account' => $this->formatAccountSummary($account->fresh()),
        ]);
    }

    public function wipeTrades(Request $request, TradingAccount $account): JsonResponse
    {
        abort_unless($account->user_id === $request->user()->id, 403);
        $this->deleteAccountScreenshots($account);
        $account->trades()->delete();
        $account->dailyJournals()->delete();

        return response()->json([
            'message' => 'Seluruh riwayat posisi pada akun ini telah dihapus.',
            'account' => $this->formatAccountSummary($account->fresh()),
        ]);
    }

    private function deleteAccountScreenshots(TradingAccount $account): void
    {
        $paths = $account->trades()
            ->whereNotNull('screenshot_path')
            ->pluck('screenshot_path')
            ->all();

        if (!empty($paths)) {
            Storage::disk('public')->delete($paths);
        }
    }

    private function ensureDefaultAccountAndFetch(User $user): array
    {
        if (TradingAccount::where('user_id', $user->id)->count() === 0) {
            TradingAccount::create([
                'user_id' => $user->id,
                'name' => 'Exness Standard — Forex & Gold',
                'broker' => 'Exness',
                'account_type' => 'STANDARD',
                'currency' => 'USD',
                'initial_balance' => 1000.00,
                'default_commission_per_lot' => 0.00,
                'risk_target_percent' => 1.00,
                'is_active' => true,
            ]);
        }

        return TradingAccount::where('user_id', $user->id)
            ->orderBy('id')
            ->get()
            ->map(fn (TradingAccount $acc) => $this->formatAccountSummary($acc))
            ->values()
            ->all();
    }

    private function formatAccountSummary(TradingAccount $account): array
    {
        $netPnl = (float) $account->trades()->sum('net_pnl');
        $tradeCount = $account->trades()->count();
        $initial = (float) $account->initial_balance;
        $equity = round($initial + $netPnl, 2);
        $roi = $initial > 0 ? round(($netPnl / $initial) * 100, 2) : 0.0;
        $rule = $this->exness->getRule($account->account_type);
        $fullLedger = $this->analytics->buildEnrichedLedger($account);
        $riskGuard = $this->analytics->computeDailyRiskStatus($account, $fullLedger);

        return [
            'id' => $account->id,
            'name' => $account->name,
            'broker' => $account->broker ?: 'Exness',
            'account_type' => $account->account_type,
            'account_type_label' => $rule['label'],
            'account_type_short' => $rule['short_label'],
            'symbol_suffix' => $rule['symbol_suffix'],
            'contract_multiplier' => $rule['contract_multiplier'],
            'spread_info' => $rule['spread_info'],
            'currency' => $account->currency,
            'initial_balance' => $initial,
            'default_commission_per_lot' => (float) $account->default_commission_per_lot,
            'risk_target_percent' => (float) $account->risk_target_percent,
            'max_daily_losses' => (int) ($account->max_daily_losses ?? 3),
            'max_daily_loss_percent' => (float) ($account->max_daily_loss_percent ?? 3.0),
            'max_daily_loss_amount' => $account->max_daily_loss_amount !== null ? (float) $account->max_daily_loss_amount : null,
            'net_pnl' => round($netPnl, 2),
            'current_equity' => $equity,
            'roi_percent' => $roi,
            'trade_count' => $tradeCount,
            'risk_guard' => $riskGuard,
        ];
    }
}
