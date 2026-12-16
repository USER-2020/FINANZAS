<?php

namespace App\Services\PersonalFinance;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Notifications\DatabaseNotification;

class FinanceInbox
{
    public static function type(User $user, string $source): string
    {
        return 'finance:'.$user->client_id.':'.$source;
    }

    public static function query(User $user): MorphMany
    {
        $sources = ['recurring' => 'recurring-transactions', 'budget' => 'budgets'];
        $types = [];
        foreach ($sources as $source => $module) {
            if (FinancePreferences::canUse($user, $module)) {
                $types[] = self::type($user, $source);
            }
        }

        return $user->notifications()->whereIn('type', $types);
    }

    public static function for(?User $user): array
    {
        if (! $user) {
            return ['unread' => 0, 'items' => []];
        }

        $query = self::query($user);

        return [
            'unread' => (clone $query)->whereNull('read_at')->count(),
            'items' => $query->reorder()->orderByRaw('CASE WHEN read_at IS NULL THEN 0 ELSE 1 END')
                ->latest()->limit(50)->get()->map(fn (DatabaseNotification $notification) => [
                    ...$notification->data,
                    'id' => $notification->id,
                    'read_at' => $notification->read_at?->toISOString(),
                    'created_at' => $notification->created_at->toISOString(),
                ]),
        ];
    }
}
