<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trading_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('broker', 120)->nullable();
            $table->enum('account_type', ['LIVE', 'DEMO', 'PROP_FIRM', 'CENT'])->default('LIVE');
            $table->string('currency', 10)->default('USD');
            $table->decimal('initial_balance', 15, 2)->default(10000.00);
            $table->decimal('default_commission_per_lot', 10, 2)->default(7.00);
            $table->decimal('risk_target_percent', 5, 2)->default(1.00);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trading_accounts');
    }
};
