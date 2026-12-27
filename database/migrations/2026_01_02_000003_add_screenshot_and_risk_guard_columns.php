<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('trades', 'screenshot_path')) {
            Schema::table('trades', function (Blueprint $table) {
                $table->string('screenshot_path', 255)->nullable()->after('notes');
            });
        }

        Schema::table('trading_accounts', function (Blueprint $table) {
            if (!Schema::hasColumn('trading_accounts', 'max_daily_losses')) {
                $table->unsignedTinyInteger('max_daily_losses')->default(3)->after('risk_target_percent');
            }
            if (!Schema::hasColumn('trading_accounts', 'max_daily_loss_percent')) {
                $table->decimal('max_daily_loss_percent', 5, 2)->default(3.00)->after('max_daily_losses');
            }
            if (!Schema::hasColumn('trading_accounts', 'max_daily_loss_amount')) {
                $table->decimal('max_daily_loss_amount', 15, 2)->nullable()->after('max_daily_loss_percent');
            }
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('trades', 'screenshot_path')) {
            Schema::table('trades', function (Blueprint $table) {
                $table->dropColumn('screenshot_path');
            });
        }

        Schema::table('trading_accounts', function (Blueprint $table) {
            $cols = array_filter(
                ['max_daily_losses', 'max_daily_loss_percent', 'max_daily_loss_amount'],
                fn ($c) => Schema::hasColumn('trading_accounts', $c)
            );
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
