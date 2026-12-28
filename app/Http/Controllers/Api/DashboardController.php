<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TradingAccount;
use App\Services\PortfolioAnalyticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly PortfolioAnalyticsService $analytics)
    {
    }

    public function show(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $account = $request->filled('account_id')
            ? TradingAccount::where('user_id', $userId)->findOrFail($request->integer('account_id'))
            : TradingAccount::where('user_id', $userId)->orderBy('id')->firstOrFail();

        $data = $this->analytics->computeDashboard($account, [
            'period' => $request->query('period', 'all'),
            'instrument' => $request->query('instrument', 'all'),
            'direction' => $request->query('direction', 'all'),
        ]);

        return response()->json(array_merge([
            'account_id' => $account->id,
        ], $data));
    }
}
