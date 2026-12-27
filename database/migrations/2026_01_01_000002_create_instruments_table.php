<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('instruments', function (Blueprint $table) {
            $table->id();
            $table->string('symbol', 20)->unique();
            $table->string('name', 100);
            $table->enum('category', ['GOLD_METALS', 'FOREX_MAJOR', 'FOREX_CROSS', 'CUSTOM'])->default('FOREX_MAJOR');
            $table->decimal('contract_size', 15, 2)->default(100000.00);
            $table->decimal('pip_size', 10, 6)->default(0.000100);
            $table->unsignedTinyInteger('price_decimals')->default(5);
            $table->string('quote_currency', 10)->default('USD');
            $table->boolean('base_is_usd')->default(false);
            $table->decimal('default_quote_to_usd', 12, 6)->default(1.000000);
            $table->timestamps();

            $table->index('category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('instruments');
    }
};
