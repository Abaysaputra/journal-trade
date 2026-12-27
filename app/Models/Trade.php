<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Trade extends Model
{
    protected $fillable = [
        'trading_account_id',
        'instrument_id',
        'trade_setup_id',
        'direction',
        'lots',
        'entry_price',
        'exit_price',
        'stop_loss',
        'take_profit',
        'commission',
        'swap',
        'conversion_rate',
        'use_manual_pnl',
        'pips',
        'gross_pnl',
        'net_pnl',
        'risk_pips',
        'risk_amount',
        'r_multiple',
        'planned_rr',
        'outcome',
        'session',
        'opened_at',
        'closed_at',
        'close_date',
        'notes',
        'screenshot_path',
    ];

    protected $casts = [
        'lots' => 'float',
        'entry_price' => 'float',
        'exit_price' => 'float',
        'stop_loss' => 'float',
        'take_profit' => 'float',
        'commission' => 'float',
        'swap' => 'float',
        'conversion_rate' => 'float',
        'use_manual_pnl' => 'boolean',
        'pips' => 'float',
        'gross_pnl' => 'float',
        'net_pnl' => 'float',
        'risk_pips' => 'float',
        'risk_amount' => 'float',
        'r_multiple' => 'float',
        'planned_rr' => 'float',
    ];

    public function tradingAccount(): BelongsTo
    {
        return $this->belongsTo(TradingAccount::class);
    }

    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    public function setup(): BelongsTo
    {
        return $this->belongsTo(TradeSetup::class, 'trade_setup_id');
    }
}
