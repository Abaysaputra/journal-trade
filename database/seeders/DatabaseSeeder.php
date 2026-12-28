<?php

namespace Database\Seeders;

use App\Models\DailyJournal;
use App\Models\Instrument;
use App\Models\Trade;
use App\Models\TradeSetup;
use App\Models\TradingAccount;
use App\Models\User;
use App\Services\ForexCalculatorService;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::updateOrCreate(
            ['username' => 'abayfx'],
            [
                'name' => 'AbayFx Trader',
                'email' => 'admin@abayfx.local',
                'password' => Hash::make('AbayFx2026!'),
            ]
        );

        $account = TradingAccount::firstOrCreate(
            ['user_id' => $user->id, 'name' => 'Exness Standard — Forex & Gold'],
            [
                'broker' => 'Exness',
                'account_type' => 'STANDARD',
                'currency' => 'USD',
                'initial_balance' => 1000.00,
                'default_commission_per_lot' => 0.00,
                'risk_target_percent' => 1.00,
                'is_active' => true,
            ]
        );

        $instrumentsData = [
            ['symbol' => 'XAUUSD', 'name' => 'Gold / US Dollar',                  'category' => 'GOLD_METALS', 'contract_size' => 100,    'pip_size' => 0.1,    'price_decimals' => 3, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 11.0],
            ['symbol' => 'XAGUSD', 'name' => 'Silver / US Dollar',                'category' => 'GOLD_METALS', 'contract_size' => 5000,   'pip_size' => 0.01,   'price_decimals' => 3, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 15.0],
            ['symbol' => 'EURUSD', 'name' => 'Euro / US Dollar',                  'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 7.0],
            ['symbol' => 'GBPUSD', 'name' => 'British Pound / US Dollar',         'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 7.0],
            ['symbol' => 'AUDUSD', 'name' => 'Australian Dollar / US Dollar',     'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 7.0],
            ['symbol' => 'NZDUSD', 'name' => 'New Zealand Dollar / US Dollar',    'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 7.0],
            ['symbol' => 'USDJPY', 'name' => 'US Dollar / Japanese Yen',          'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.01,   'price_decimals' => 3, 'quote_currency' => 'JPY', 'base_is_usd' => true,  'default_quote_to_usd' => 0.006452, 'zero_commission_per_lot' => 7.0],
            ['symbol' => 'USDCAD', 'name' => 'US Dollar / Canadian Dollar',       'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'CAD', 'base_is_usd' => true,  'default_quote_to_usd' => 0.72,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'USDCHF', 'name' => 'US Dollar / Swiss Franc',           'category' => 'FOREX_MAJOR', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'CHF', 'base_is_usd' => true,  'default_quote_to_usd' => 1.13,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'GBPJPY', 'name' => 'British Pound / Japanese Yen',      'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.01,   'price_decimals' => 3, 'quote_currency' => 'JPY', 'base_is_usd' => false, 'default_quote_to_usd' => 0.006452, 'zero_commission_per_lot' => 7.0],
            ['symbol' => 'EURJPY', 'name' => 'Euro / Japanese Yen',               'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.01,   'price_decimals' => 3, 'quote_currency' => 'JPY', 'base_is_usd' => false, 'default_quote_to_usd' => 0.006452, 'zero_commission_per_lot' => 7.0],
            ['symbol' => 'AUDJPY', 'name' => 'Australian Dollar / Japanese Yen',  'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.01,   'price_decimals' => 3, 'quote_currency' => 'JPY', 'base_is_usd' => false, 'default_quote_to_usd' => 0.006452, 'zero_commission_per_lot' => 7.0],
            ['symbol' => 'EURGBP', 'name' => 'Euro / British Pound',              'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'GBP', 'base_is_usd' => false, 'default_quote_to_usd' => 1.27,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'EURAUD', 'name' => 'Euro / Australian Dollar',          'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'AUD', 'base_is_usd' => false, 'default_quote_to_usd' => 0.65,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'GBPAUD', 'name' => 'British Pound / Australian Dollar', 'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'AUD', 'base_is_usd' => false, 'default_quote_to_usd' => 0.65,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'EURCHF', 'name' => 'Euro / Swiss Franc',                'category' => 'FOREX_CROSS', 'contract_size' => 100000, 'pip_size' => 0.0001, 'price_decimals' => 5, 'quote_currency' => 'CHF', 'base_is_usd' => false, 'default_quote_to_usd' => 1.13,     'zero_commission_per_lot' => 7.0],
            ['symbol' => 'USTEC',  'name' => 'US Tech 100 (Nasdaq)',              'category' => 'INDICES',     'contract_size' => 1,      'pip_size' => 1.0,    'price_decimals' => 2, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 1.25],
            ['symbol' => 'BTCUSD', 'name' => 'Bitcoin / US Dollar',               'category' => 'CRYPTO',      'contract_size' => 1,      'pip_size' => 1.0,    'price_decimals' => 2, 'quote_currency' => 'USD', 'base_is_usd' => false, 'default_quote_to_usd' => 1.0,      'zero_commission_per_lot' => 8.75],
        ];

        $instruments = [];
        foreach ($instrumentsData as $row) {
            $instruments[$row['symbol']] = Instrument::updateOrCreate(
                ['symbol' => $row['symbol']],
                $row
            );
        }

        $setupsData = [
            ['name' => 'SMC / BOS',       'color' => '#10b981', 'description' => 'Smart Money Concept & Break of Structure'],
            ['name' => 'Supply & Demand', 'color' => '#f59e0b', 'description' => 'Eksekusi di zona Supply atau Demand HTF'],
            ['name' => 'Breakout',        'color' => '#3b82f6', 'description' => 'Breakout struktur kunci atau sesi Asia/London'],
            ['name' => 'Pullback',        'color' => '#8b5cf6', 'description' => 'Trend continuation melalui retracement'],
            ['name' => 'Price Action',    'color' => '#06b6d4', 'description' => 'Pola candlestick & struktur support/resistance'],
            ['name' => 'Liquidity Sweep', 'color' => '#ec4899', 'description' => 'Fakeout / sweep likuiditas lalu reversal'],
            ['name' => 'News Event',      'color' => '#ef4444', 'description' => 'Eksekusi pasca rilis berita berdampak tinggi'],
        ];

        $setups = [];
        foreach ($setupsData as $s) {
            $setups[$s['name']] = TradeSetup::firstOrCreate(
                ['user_id' => $user->id, 'name' => $s['name']],
                ['color' => $s['color'], 'description' => $s['description']]
            );
        }

        // Seed sample closed trades only if account currently has no trades
        if ($account->trades()->count() === 0) {
            self::seedSampleTrades($account, $instruments, $setups);
        }
    }

    public static function seedSampleTrades(TradingAccount $account, array $instruments, array $setups): void
    {
        $exness = new \App\Services\ExnessRuleService();
        $calculator = new ForexCalculatorService($exness);
        $now = Carbon::now();
        $baseMonth = $now->copy()->startOfMonth();

        $makeTime = function (int $dayOffset, int $hour, int $min) use ($baseMonth, $now): Carbon {
            $d = $baseMonth->copy()->addDays($dayOffset)->setTime($hour, $min);
            if ($d->gt($now)) {
                $d->subMonth();
            }
            return $d;
        };

        $samples = [
            ['symbol' => 'XAUUSD', 'setup' => 'SMC / BOS',       'dir' => 'BUY',  'lots' => 0.05, 'entry' => 2618.50, 'exit' => 2631.00, 'sl' => 2613.50, 'tp' => 2633.50, 'swap' => 0,    'open' => $makeTime(1, 14, 15),  'close' => $makeTime(1, 16, 40),  'session' => 'London-NY Overlap', 'notes' => 'Break of structure H1 di zona demand, konfirmasi M15 kuat.'],
            ['symbol' => 'EURUSD', 'setup' => 'Supply & Demand', 'dir' => 'SELL', 'lots' => 0.10, 'entry' => 1.08420, 'exit' => 1.08080, 'sl' => 1.08590, 'tp' => 1.08050, 'swap' => 0,    'open' => $makeTime(2, 15, 0),   'close' => $makeTime(2, 18, 25),  'session' => 'London',            'notes' => 'Rejection kuat di area supply daily sebelum rilis data US.'],
            ['symbol' => 'XAUUSD', 'setup' => 'Price Action',    'dir' => 'SELL', 'lots' => 0.05, 'entry' => 2636.20, 'exit' => 2641.20, 'sl' => 2641.20, 'tp' => 2624.00, 'swap' => 0,    'open' => $makeTime(3, 19, 30),  'close' => $makeTime(3, 20, 15),  'session' => 'New York',          'notes' => 'Terkena SL. Terlalu cepat entry counter trend saat momentum bullish kuat.'],
            ['symbol' => 'GBPUSD', 'setup' => 'Pullback',        'dir' => 'BUY',  'lots' => 0.10, 'entry' => 1.26450, 'exit' => 1.26980, 'sl' => 1.26250, 'tp' => 1.27000, 'swap' => -0.3, 'open' => $makeTime(6, 14, 20),  'close' => $makeTime(6, 21, 10),  'session' => 'London',            'notes' => 'Retest EMA 50 M30 + bullish engulfing, eksekusi disiplin.'],
            ['symbol' => 'XAUUSD', 'setup' => 'Breakout',        'dir' => 'BUY',  'lots' => 0.05, 'entry' => 2642.00, 'exit' => 2653.50, 'sl' => 2637.00, 'tp' => 2654.00, 'swap' => 0,    'open' => $makeTime(7, 19, 10),  'close' => $makeTime(7, 21, 45),  'session' => 'London-NY Overlap', 'notes' => 'Breakout London high dengan volume NY open, TP tercapai bersih.'],
            ['symbol' => 'USDJPY', 'setup' => 'Breakout',        'dir' => 'BUY',  'lots' => 0.10, 'entry' => 153.200, 'exit' => 152.850, 'sl' => 152.850, 'tp' => 154.000, 'swap' => 0.2,  'open' => $makeTime(9, 9, 30),   'close' => $makeTime(9, 13, 20),  'session' => 'Asian',             'notes' => 'False breakout sesi Asia. Pelajaran: tunggu konfirmasi close candle H1.'],
            ['symbol' => 'XAUUSD', 'setup' => 'Liquidity Sweep', 'dir' => 'SELL', 'lots' => 0.05, 'entry' => 2662.40, 'exit' => 2652.00, 'sl' => 2667.40, 'tp' => 2651.00, 'swap' => 0,    'open' => $makeTime(10, 15, 30), 'close' => $makeTime(10, 18, 50), 'session' => 'London',            'notes' => 'Sweep liquidity Asia High lalu displacement turun tajam.'],
            ['symbol' => 'EURUSD', 'setup' => 'Pullback',        'dir' => 'BUY',  'lots' => 0.10, 'entry' => 1.07950, 'exit' => 1.08370, 'sl' => 1.07750, 'tp' => 1.08400, 'swap' => -0.2, 'open' => $makeTime(13, 14, 45), 'close' => $makeTime(13, 19, 30), 'session' => 'London-NY Overlap', 'notes' => 'Setup A+, sesuai trading plan dengan R:R > 2R.'],
            ['symbol' => 'GBPJPY', 'setup' => 'News Event',      'dir' => 'BUY',  'lots' => 0.05, 'entry' => 194.400, 'exit' => 193.900, 'sl' => 193.900, 'tp' => 195.400, 'swap' => 0,    'open' => $makeTime(15, 14, 10), 'close' => $makeTime(15, 16, 0),  'session' => 'London',            'notes' => 'Volatilitas tinggi saat news UK, kena SL cepat. Risk tetap terjaga ~1%.'],
            ['symbol' => 'XAUUSD', 'setup' => 'Supply & Demand', 'dir' => 'BUY',  'lots' => 0.05, 'entry' => 2648.00, 'exit' => 2664.20, 'sl' => 2642.00, 'tp' => 2665.00, 'swap' => -0.5, 'open' => $makeTime(16, 19, 0),  'close' => $makeTime(17, 15, 10), 'session' => 'New York',          'notes' => 'Hold swing semalam di zona demand H4. Profit terbaik bulan ini.'],
            ['symbol' => 'USDJPY', 'setup' => 'SMC / BOS',       'dir' => 'SELL', 'lots' => 0.10, 'entry' => 154.600, 'exit' => 153.750, 'sl' => 155.000, 'tp' => 153.700, 'swap' => -0.2, 'open' => $makeTime(20, 19, 45), 'close' => $makeTime(20, 22, 30), 'session' => 'New York',          'notes' => 'DXY melemah setelah data inflasi, eksekusi tepat di FVG M15.'],
            ['symbol' => 'XAUUSD', 'setup' => 'Pullback',        'dir' => 'BUY',  'lots' => 0.05, 'entry' => 2668.50, 'exit' => 2676.00, 'sl' => 2664.50, 'tp' => 2676.50, 'swap' => 0,    'open' => $makeTime(21, 14, 30), 'close' => $makeTime(21, 17, 15), 'session' => 'London-NY Overlap', 'notes' => 'Trend continuation bersih mengikuti struktur bullish Gold.'],
        ];

        foreach ($samples as $s) {
            $inst = $instruments[$s['symbol']];
            $commPerLot = $exness->getCommissionPerLot($account, $inst);
            $calc = $calculator->calculate($inst, [
                'direction' => $s['dir'],
                'lots' => $s['lots'],
                'entry_price' => $s['entry'],
                'exit_price' => $s['exit'],
                'stop_loss' => $s['sl'],
                'take_profit' => $s['tp'],
                'commission' => round($commPerLot * $s['lots'], 2),
                'swap' => $s['swap'],
            ], $account);

            Trade::create([
                'trading_account_id' => $account->id,
                'instrument_id' => $inst->id,
                'trade_setup_id' => $setups[$s['setup']]->id ?? null,
                'direction' => $s['dir'],
                'lots' => $s['lots'],
                'entry_price' => $s['entry'],
                'exit_price' => $s['exit'],
                'stop_loss' => $s['sl'],
                'take_profit' => $s['tp'],
                'commission' => $calc['commission'],
                'swap' => $calc['swap'],
                'use_manual_pnl' => false,
                'pips' => $calc['pips'],
                'gross_pnl' => $calc['gross_pnl'],
                'net_pnl' => $calc['net_pnl'],
                'risk_pips' => $calc['risk_pips'],
                'risk_amount' => $calc['risk_amount'],
                'r_multiple' => $calc['r_multiple'],
                'planned_rr' => $calc['planned_rr'],
                'outcome' => $calc['outcome'],
                'session' => $s['session'],
                'opened_at' => $s['open'],
                'closed_at' => $s['close'],
                'close_date' => $s['close']->format('Y-m-d'),
                'notes' => $s['notes'],
            ]);
        }

        DailyJournal::updateOrCreate(
            ['trading_account_id' => $account->id, 'journal_date' => $makeTime(17, 15, 10)->format('Y-m-d')],
            [
                'mood' => 'DISCIPLINED',
                'summary_note' => 'Sabar menahan posisi swing XAUUSD hingga dekat TP H4.',
                'lesson_learned' => 'Eksekusi di zona demand HTF memberikan R-Multiple terbaik.',
            ]
        );
    }
}
