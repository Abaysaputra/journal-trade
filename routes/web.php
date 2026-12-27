<?php

use Illuminate\Support\Facades\Route;

// Serve the React SPA for all non-API routes
Route::view('/{any?}', 'app')->where('any', '^(?!api).*$');
