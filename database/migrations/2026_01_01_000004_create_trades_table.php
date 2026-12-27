<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trading_account_id')->constrained('trading_accounts')->cascadeOnDelete();
            $table->foreignId('instrument_id')->constrained('instruments')->restrictOnDelete();
            $table->foreignId('trade_setup_id')->nullable()->constrained('trade_setups')->nullOnDelete();
            $table->enum('direction', ['BUY', 'SELL']);
            $table->decimal('lots', 10, 2);
            $table->decimal('entry_price', 15, 6);
            $table->decimal('exit_price', 15, 6);
            $table->decimal('stop_loss', 15, 6)->nullable();
            $table->decimal('take_profit', 15, 6)->nullable();
            $table->decimal('commission', 12, 2)->default(0.00);
            $table->decimal('swap', 12, 2)->default(0.00);
            $table->decimal('conversion_rate', 12, 6)->nullable();
            $table->boolean('use_manual_pnl')->default(false);
            $table->decimal('pips', 12, 2)->default(0.00);
            $table->decimal('gross_pnl', 15, 2)->default(0.00);
            $table->decimal('net_pnl', 15, 2)->default(0.00);
            $table->decimal('risk_pips', 12, 2)->nullable();
            $table->decimal('risk_amount', 15, 2)->nullable();
            $table->decimal('r_multiple', 8, 2)->nullable();
            $table->decimal('planned_rr', 8, 2)->nullable();
            $table->enum('outcome', ['WIN', 'LOSS', 'BE'])->default('BE');
            $table->enum('session', ['Asian', 'London', 'London-NY Overlap', 'New York'])->default('London');
            $table->dateTime('opened_at')->nullable();
            $table->dateTime('closed_at');
            $table->date('close_date');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['trading_account_id', 'closed_at'], 'idx_trades_account_closed');
            $table->index(['trading_account_id', 'close_date'], 'idx_trades_account_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trades');
    }
};
