<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('finance_preferences')->nullable();
        });

        Schema::table('recurring_transactions', function (Blueprint $table) {
            $table->date('anchor_date')->nullable();
            $table->index(['user_id', 'status', 'next_date'], 'recurring_user_status_date');
        });

        Schema::create('recurring_confirmations', function (Blueprint $table) {
            $table->foreignId('recurring_transaction_id')->constrained()->cascadeOnDelete();
            $table->date('due_date');
            $table->foreignId('financial_movement_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('created_at');
            $table->primary(['recurring_transaction_id', 'due_date']);
            $table->unique('financial_movement_id');
        });

        Schema::create('finance_email_deliveries', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('finance_email_deliveries');
        Schema::dropIfExists('recurring_confirmations');

        Schema::table('recurring_transactions', function (Blueprint $table) {
            $table->dropIndex('recurring_user_status_date');
            $table->dropColumn('anchor_date');
        });

        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('finance_preferences'));
    }
};
