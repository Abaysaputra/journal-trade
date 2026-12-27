<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Instrument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InstrumentController extends Controller
{
    public function index(): JsonResponse
    {
        $instruments = Instrument::orderByRaw("FIELD(category, 'GOLD_METALS', 'INDICES', 'CRYPTO', 'FOREX_MAJOR', 'FOREX_CROSS', 'CUSTOM')")
            ->orderBy('id')
            ->get();

        return response()->json(['instruments' => $instruments]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'symbol' => ['required', 'string', 'max:20'],
            'name' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'in:GOLD_METALS,INDICES,CRYPTO,FOREX_MAJOR,FOREX_CROSS,CUSTOM'],
            'contract_size' => ['nullable', 'numeric', 'min:1'],
            'pip_size' => ['nullable', 'numeric', 'min:0.000001'],
            'price_decimals' => ['nullable', 'integer', 'min:0', 'max:6'],
            'quote_currency' => ['nullable', 'string', 'max:10'],
            'base_is_usd' => ['nullable', 'boolean'],
            'default_quote_to_usd' => ['nullable', 'numeric', 'min:0.000001'],
        ]);

        $symbol = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $validated['symbol']));
        $isJpy = str_ends_with($symbol, 'JPY');
        $isGold = str_starts_with($symbol, 'XAU');
        $isSilver = str_starts_with($symbol, 'XAG');
        $quote = $validated['quote_currency'] ?? (strlen($symbol) >= 6 ? substr($symbol, 3, 3) : 'USD');

        $instrument = Instrument::firstOrCreate(
            ['symbol' => $symbol],
            [
                'name' => $validated['name'] ?? $symbol,
                'category' => $validated['category'] ?? ($isGold || $isSilver ? 'GOLD_METALS' : 'CUSTOM'),
                'contract_size' => $validated['contract_size'] ?? ($isGold ? 100 : ($isSilver ? 5000 : 100000)),
                'pip_size' => $validated['pip_size'] ?? ($isGold ? 0.1 : ($isJpy || $isSilver ? 0.01 : 0.0001)),
                'price_decimals' => $validated['price_decimals'] ?? ($isGold ? 2 : ($isJpy || $isSilver ? 3 : 5)),
                'quote_currency' => strtoupper($quote),
                'base_is_usd' => $validated['base_is_usd'] ?? str_starts_with($symbol, 'USD'),
                'default_quote_to_usd' => $validated['default_quote_to_usd'] ?? (strtoupper($quote) === 'USD' ? 1.0 : ($isJpy ? 0.006452 : 1.0)),
            ]
        );

        return response()->json(['instrument' => $instrument], 201);
    }
}
