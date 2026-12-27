<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Safely expand account_type enum to include Exness types, migrate legacy rows, then narrow to Exness types
        DB::statement("
            ALTER TABLE trading_accounts
            MODIFY COLUMN account_type
            ENUM('LIVE','DEMO','PROP_FIRM','CENT','STANDARD','STANDARD_CENT','PRO','RAW_SPREAD','ZERO')
            NOT NULL DEFAULT 'STANDARD'
        ");

        DB::table('trading_accounts')->whereIn('account_type', ['LIVE', 'DEMO', 'PROP_FIRM'])->update([
            'account_type' => 'STANDARD',
            'broker' => 'Exness',
            'default_commission_per_lot' => 0.00,
        ]);

        DB::table('trading_accounts')->where('account_type', 'CENT')->update([
            'account_type' => 'STANDARD_CENT',
            'broker' => 'Exness',
            'default_commission_per_lot' => 0.00,
        ]);

        DB::statement("
            ALTER TABLE trading_accounts
            MODIFY COLUMN account_type
            ENUM('STANDARD','STANDARD_CENT','PRO','RAW_SPREAD','ZERO')
            NOT NULL DEFAULT 'STANDARD'
        ");

        // 2. Add Exness Zero per-instrument commission & update XAUUSD to official Exness pip spec (0.01, 3 decimals)
        if (!Schema::hasColumn('instruments', 'zero_commission_per_lot')) {
            Schema::table('instruments', function (Blueprint $table) {
                $table->decimal('zero_commission_per_lot', 10, 2)->default(7.00)->after('default_quote_to_usd');
            });
        }

        DB::table('instruments')->where('symbol', 'XAUUSD')->update([
            'pip_size' => 0.100000,
            'price_decimals' => 3,
            'zero_commission_per_lot' => 11.00, // Exness Zero: $5.50/side = $11.00 round-turn
        ]);

        DB::table('instruments')->where('symbol', 'XAGUSD')->update([
            'zero_commission_per_lot' => 15.00,
        ]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('instruments', 'zero_commission_per_lot')) {
            Schema::table('instruments', function (Blueprint $table) {
                $table->dropColumn('zero_commission_per_lot');
            });
        }

        DB::table('instruments')->where('symbol', 'XAUUSD')->update([
            'pip_size' => 0.100000,
            'price_decimals' => 2,
        ]);

        DB::statement("
            ALTER TABLE trading_accounts
            MODIFY COLUMN account_type
            ENUM('LIVE','DEMO','PROP_FIRM','CENT','STANDARD','STANDARD_CENT','PRO','RAW_SPREAD','ZERO')
            NOT NULL DEFAULT 'LIVE'
        ");

        DB::table('trading_accounts')->where('account_type', 'STANDARD_CENT')->update(['account_type' => 'CENT']);
        DB::table('trading_accounts')->whereIn('account_type', ['STANDARD', 'PRO', 'RAW_SPREAD', 'ZERO'])->update(['account_type' => 'LIVE']);

        DB::statement("
            ALTER TABLE trading_accounts
            MODIFY COLUMN account_type
            ENUM('LIVE','DEMO','PROP_FIRM','CENT')
            NOT NULL DEFAULT 'LIVE'
        ");
    }
};
