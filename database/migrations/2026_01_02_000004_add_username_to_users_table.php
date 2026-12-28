<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'username')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('username', 60)->nullable()->unique()->after('name');
            });
        }

        // Ensure default user has username 'abayfx' and known secure password 'AbayFx2026!'
        $user = DB::table('users')->orderBy('id')->first();
        if ($user) {
            DB::table('users')->where('id', $user->id)->update([
                'name' => 'AbayFx Trader',
                'username' => 'abayfx',
                'email' => 'admin@abayfx.local',
                'password' => Hash::make('AbayFx2026!'),
                'updated_at' => now(),
            ]);
        } else {
            DB::table('users')->insert([
                'name' => 'AbayFx Trader',
                'username' => 'abayfx',
                'email' => 'admin@abayfx.local',
                'password' => Hash::make('AbayFx2026!'),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'username')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropUnique(['username']);
                $table->dropColumn('username');
            });
        }
    }
};
