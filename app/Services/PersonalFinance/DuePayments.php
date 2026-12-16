<?php

namespace App\Services\PersonalFinance;

use App\Models\RecurringTransaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

class DuePayments
{
    public static function query(User $user): Builder
    {
        return RecurringTransaction::query()->forOwner($user)->where('status', 'Activo')->where('type', 'Gasto');
    }

    public static function dashboard(User $user): ?array
    {
        if (! FinancePreferences::canUse($user, 'recurring-transactions')) {
            return null;
        }

        $today = CarbonImmutable::today(FinancePreferences::for($user)['timezone']);
        $payments = self::query($user)->whereDate('next_date', '<=', $today->addDays(7)->toDateString());

        return [
            'today' => $today->toDateString(),
            'total' => (clone $payments)->count(),
            'items' => $payments->orderBy('next_date')->orderBy('id')->limit(6)
                ->get(['id', 'concept', 'amount', 'next_date'])
                ->map(fn (RecurringTransaction $payment) => [
                    'id' => $payment->id,
                    'concept' => $payment->concept,
                    'amount' => $payment->amount,
                    'due_date' => $payment->next_date->toDateString(),
                ]),
        ];
    }

    public static function url(RecurringTransaction $payment): string
    {
        return route('recurring-transactions.index', [
            'payment' => $payment->id,
            'due' => $payment->next_date->toDateString(),
        ]);
    }
}
