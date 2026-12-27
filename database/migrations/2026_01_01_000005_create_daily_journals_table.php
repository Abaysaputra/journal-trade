<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_journals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trading_account_id')->constrained('trading_accounts')->cascadeOnDelete();
            $table->date('journal_date');
            $table->enum('mood', ['CONFIDENT', 'DISCIPLINED', 'NEUTRAL', 'ANXIOUS', 'FOMO', 'REVENGE'])->nullable();
            $table->text('summary_note')->nullable();
            $table->text('lesson_learned')->nullable();
            $table->timestamps();

            $table->unique(['trading_account_id', 'journal_date'], 'uq_account_journal_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_journals');
    }
};
