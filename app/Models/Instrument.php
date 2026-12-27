<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Instrument extends Model
{
    protected $fillable = [
        'symbol',
        'name',
        'category',
        'contract_size',
        'pip_size',
        'price_decimals',
        'quote_currency',
        'base_is_usd',
        'default_quote_to_usd',
        'zero_commission_per_lot',
    ];

    protected $casts = [
        'contract_size' => 'float',
        'pip_size' => 'float',
        'price_decimals' => 'integer',
        'base_is_usd' => 'boolean',
        'default_quote_to_usd' => 'float',
        'zero_commission_per_lot' => 'float',
    ];

    public function trades(): HasMany
    {
        return $this->hasMany(Trade::class);
    }
}
