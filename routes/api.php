<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InstrumentController;
use App\Http\Controllers\Api\TradeController;
use Illuminate\Support\Facades\Route;

Route::get('/bootstrap', [AccountController::class, 'bootstrap']);

// Trading Accounts / Portfolios
Route::get('/accounts', [AccountController::class, 'index']);
Route::post('/accounts', [AccountController::class, 'store']);
Route::put('/accounts/{account}', [AccountController::class, 'update']);
Route::delete('/accounts/{account}', [AccountController::class, 'destroy']);
Route::post('/accounts/{account}/seed-demo', [AccountController::class, 'seedDemo']);
Route::delete('/accounts/{account}/trades', [AccountController::class, 'wipeTrades']);

// Instruments (Forex & Gold Master)
Route::get('/instruments', [InstrumentController::class, 'index']);
Route::post('/instruments', [InstrumentController::class, 'store']);

// Dashboard Analytics
Route::get('/dashboard', [DashboardController::class, 'show']);

// Calendar P&L, Daily Equity & Daily Journals
Route::get('/calendar', [CalendarController::class, 'show']);
Route::put('/calendar/journal', [CalendarController::class, 'upsertJournal']);

// Closed Trades CRUD & CSV Export
Route::get('/trades/export-csv', [TradeController::class, 'exportCsv']);
Route::get('/trades', [TradeController::class, 'index']);
Route::post('/trades', [TradeController::class, 'store']);
Route::put('/trades/{trade}', [TradeController::class, 'update']);
Route::delete('/trades/{trade}', [TradeController::class, 'destroy']);
