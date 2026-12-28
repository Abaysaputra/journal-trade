<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DailyJournal;
use App\Models\TradingAccount;
use App\Services\PortfolioAnalyticsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CalendarController extends Controller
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

        $now = Carbon::now();
        $year = $request->integer('year', $now->year);
        $month = max(1, min(12, $request->integer('month', $now->month)));

        $calendar = $this->analytics->buildCalendarMonth($account, $year, $month);

        return response()->json(array_merge([
            'account_id' => $account->id,
        ], $calendar));
    }

    public function upsertJournal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'trading_account_id' => ['required', 'exists:trading_accounts,id'],
            'journal_date' => ['required', 'date'],
            'mood' => ['nullable', 'in:CONFIDENT,DISCIPLINED,NEUTRAL,ANXIOUS,FOMO,REVENGE'],
            'summary_note' => ['nullable', 'string'],
            'lesson_learned' => ['nullable', 'string'],
        ]);

        $account = TradingAccount::where('user_id', $request->user()->id)
            ->findOrFail($validated['trading_account_id']);

        $journal = DailyJournal::updateOrCreate(
            [
                'trading_account_id' => $account->id,
                'journal_date' => Carbon::parse($validated['journal_date'])->format('Y-m-d'),
            ],
            [
                'mood' => $validated['mood'] ?: null,
                'summary_note' => $validated['summary_note'] ?? null,
                'lesson_learned' => $validated['lesson_learned'] ?? null,
            ]
        );

        return response()->json(['journal' => $journal]);
    }
}
