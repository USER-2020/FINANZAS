<?php

namespace App\Services\PersonalFinance;

use App\Models\PersonalBudget;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

class BudgetAlerts
{
    public function reached(User $user, CarbonImmutable $today): Collection
    {
        $date = $today->toDateString();
        $budgets = PersonalBudget::query()->where('client_id', $user->client_id)->where('user_id', $user->id)
            ->where('status', 'Activo')->where('amount', '>', 0)->whereDate('start_date', '<=', $date)
            ->where(fn ($query) => $query->whereNull('end_date')->orWhereDate('end_date', '>=', $date))->get();

        return $budgets->map(function (PersonalBudget $budget) use ($user, $today, $date) {
            $startOfPeriod = match ($budget->period) {
                'Semanal' => $today->startOfWeek(CarbonImmutable::MONDAY),
                'Anual' => $today->startOfYear(),
                default => $today->startOfMonth(),
            };
            $spent = $user->financialMovements()->where('client_id', $user->client_id)->where('type', 'Gasto')
                ->whereNotIn('status', ['Cancelado', 'Rechazado'])
                ->whereDate('movement_date', '>=', max($startOfPeriod->toDateString(), $budget->start_date->toDateString()))
                ->whereDate('movement_date', '<=', $date)
                ->when($budget->category_id, fn ($query) => $query->where('category_id', $budget->category_id))
                ->sum('amount');

            $threshold = collect([100, 90, 75])->first(fn (int $level) => $spent * 100 >= $budget->amount * $level);

            return $threshold ? [
                'budget' => $budget,
                'period_start' => $startOfPeriod->toDateString(),
                'threshold' => $threshold,
            ] : null;
        })->filter()->values();
    }
}
