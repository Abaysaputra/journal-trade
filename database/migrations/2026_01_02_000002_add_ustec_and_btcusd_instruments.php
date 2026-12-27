<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE instruments
            MODIFY COLUMN category
            ENUM('GOLD_METALS','INDICES','CRYPTO','FOREX_MAJOR','FOREX_CROSS','CUSTOM')
            NOT NULL DEFAULT 'FOREX_MAJOR'
        ");

        $now = now();

        DB::table('instruments')->updateOrInsert(
            ['symbol' => 'USTEC'],
            [
                'name' => 'US Tech 100 (Nasdaq)',
                'category' => 'INDICES',
                'contract_size' => 1.00,
                'pip_size' => 1.000000,
                'price_decimals' => 2,
                'quote_currency' => 'USD',
                'base_is_usd' => 0,
                'default_quote_to_usd' => 1.000000,
                'zero_commission_per_lot' => 1.25, // Exness Zero: $0.625/side round-turn
                'created_at' => $now,
                'updated_at' => $now,
            ]
        );

        DB::table('instruments')->updateOrInsert(
            ['symbol' => 'BTCUSD'],
            [
                'name' => 'Bitcoin / US Dollar',
                'category' => 'CRYPTO',
                'contract_size' => 1.00,
                'pip_size' => 1.000000,
                'price_decimals' => 2,
                'quote_currency' => 'USD',
                'base_is_usd' => 0,
                'default_quote_to_usd' => 1.000000,
                'zero_commission_per_lot' => 8.75, // Exness Zero: $4.375/side round-turn
                'created_at' => $now,
                'updated_at' => $now,
            ]
        );
    }

    public function down(): void
    {
        DB::table('instruments')->whereIn('symbol', ['USTEC', 'BTCUSD'])->delete();

        DB::statement("
            ALTER TABLE instruments
            MODIFY COLUMN category
            ENUM('GOLD_METALS','FOREX_MAJOR','FOREX_CROSS','CUSTOM')
            NOT NULL DEFAULT 'FOREX_MAJOR'
        ");
    }
};
