<?php

namespace App\Support;

use App\Models\FinancialMovement;
use App\Models\PersonalBudget;
use App\Models\SavingsGoal;
use App\Models\User;
use App\Models\PersonalCategory;
use App\Models\Department;
use App\Models\RecurringTransaction;
use App\Support\Navigation;

class FirstRecords
{
    public const KEY = 'first-records';

    public const VERSION = '1';

    public static function pending(?User $user): array
    {
        if (! $user) {
            return [];
        }

        if ($user->isSuperAdmin()) {
            return $user->createdUsers()->whereHas('roles', fn ($query) => $query->where('name', 'admin'))->exists()
                ? []
                : ['clients'];
        }

        if (! $user->client_id) {
            return [];
        }

        $modules = array_column(Navigation::forUser($user), 'key');
        $records = [
            'categories' => PersonalCategory::class,
            'departments' => Department::class,
            'financial-movements' => FinancialMovement::class,
            'budgets' => PersonalBudget::class,
            'savings-goals' => SavingsGoal::class,
            'recurring-transactions' => RecurringTransaction::class,
        ];

        return array_values(array_filter(array_keys($records), fn (string $key) =>
            (in_array($key, ['categories', 'departments'], true) || in_array($key, $modules, true))
            && ! $records[$key]::query()->where('client_id', $user->client_id)->where('user_id', $user->id)->exists()
        ));
    }
}
