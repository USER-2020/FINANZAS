<?php

namespace App\Services\PersonalFinance;

use App\Models\User;

class FinancePreferences
{
    public const DEFAULTS = [
        'email_before_due' => false,
        'email_on_due' => false,
        'weekly_email' => false,
        'budget_alerts' => true,
        'timezone' => 'America/Bogota',
        'hour' => '08:00',
    ];

    public static function for(User $user): array
    {
        return array_replace(self::DEFAULTS, $user->finance_preferences ?? []);
    }

    public static function canUse(User $user, string $module): bool
    {
        return $user->isActive() && ! $user->isSuperAdmin()
            && (! $user->hasRole('admin') || in_array($module, $user->allowedMenuModules(), true));
    }
}
