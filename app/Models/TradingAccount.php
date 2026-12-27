<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TradingAccount extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'broker',
        'account_type',
        'currency',
        'initial_balance',
        'default_commission_per_lot',
        'risk_target_percent',
        'max_daily_losses',
        'max_daily_loss_percent',
        'max_daily_loss_amount',
        'is_active',
    ];

    protected $casts = [
        'initial_balance' => 'float',
        'default_commission_per_lot' => 'float',
        'risk_target_percent' => 'float',
        'max_daily_losses' => 'integer',
        'max_daily_loss_percent' => 'float',
        'max_daily_loss_amount' => 'float',
        'is_active' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function trades(): HasMany
    {
        return $this->hasMany(Trade::class);
    }

    public function dailyJournals(): HasMany
    {
        return $this->hasMany(DailyJournal::class);
    }
}
