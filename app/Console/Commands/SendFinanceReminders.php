<?php

namespace App\Console\Commands;

use App\Models\RecurringTransaction;
use App\Models\User;
use App\Notifications\FinanceEmail;
use App\Services\PersonalFinance\BudgetAlerts;
use App\Services\PersonalFinance\DuePayments;
use App\Services\PersonalFinance\FinancePreferences;
use App\Services\PersonalFinance\FinanceInbox;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;
use Throwable;

class SendFinanceReminders extends Command
{
    protected $signature = 'finance:reminders';

    protected $description = 'Genera avisos de vencimientos y presupuestos y envía correos según las preferencias de cada usuario';

    private bool $deliveryFailed = false;

    public function handle(BudgetAlerts $budgetAlerts): int
    {
        $now = CarbonImmutable::now();
        $this->deliveryFailed = false;

        User::query()->where('status', 'Activo')->whereNotNull('client_id')->with('roles')->chunkById(100,
            function (Collection $users) use ($now, $budgetAlerts) {
                foreach ($users as $user) {
                    try {
                        $this->processUser($user, $now, $budgetAlerts);
                    } catch (Throwable $exception) {
                        report($exception);
                        $this->deliveryFailed = true;
                    }
                }
            }
        );

        return $this->deliveryFailed ? self::FAILURE : self::SUCCESS;
    }

    private function processUser(User $user, CarbonImmutable $now, BudgetAlerts $budgetAlerts): void
    {
        $preferences = FinancePreferences::for($user);
        $local = $now->setTimezone($preferences['timezone']);
        $today = $local->startOfDay();
        $date = $today->toDateString();
        $sendFrom = $today->setTimeFromTimeString($preferences['hour']);
        $sendEmail = $local->betweenIncluded($sendFrom, $sendFrom->addHour()->min($today->endOfDay()));
        $canUsePayments = FinancePreferences::canUse($user, 'recurring-transactions');
        $canUseBudgets = FinancePreferences::canUse($user, 'budgets');
        $weekly = $sendEmail && $local->isMonday() && $preferences['weekly_email'];

        if ($canUsePayments) {
            $dueInThreeDays = $today->addDays(3)->toDateString();
            DuePayments::query($user)->where(fn ($query) => $query->whereDate('next_date', $date)->orWhereDate('next_date', $dueInThreeDays))->eachById(
                function (RecurringTransaction $payment) use ($user, $date, $preferences, $sendEmail) {
                    $due = $payment->next_date->toDateString();
                    $isToday = $due === $date;
                    $key = "payment:{$payment->id}:{$due}:".($isToday ? 'today' : 'before');
                    $title = $isToday ? 'Tienes un pago que vence hoy' : 'Tienes un pago que vence en tres días';
                    $url = DuePayments::url($payment);
                    $this->notifyInApp($user, $key, 'recurring', $title, $payment->concept, $url, $isToday ? 'urgent' : 'normal');

                    if ($sendEmail && $preferences[$isToday ? 'email_on_due' : 'email_before_due']
                        && DuePayments::query($user)->whereKey($payment->id)->whereDate('next_date', $due)->exists()) {
                        $this->sendEmail($user, $key, new FinanceEmail($title, ['Consulta el vencimiento y su estado en tu cuenta.'], $url));
                    }
                }
            );
        }

        $reached = $canUseBudgets && ($preferences['budget_alerts'] || $weekly)
            ? $budgetAlerts->reached($user, $today)
            : collect();

        if ($preferences['budget_alerts']) {
            foreach ($reached as $alert) {
                ['budget' => $budget, 'period_start' => $start, 'threshold' => $threshold] = $alert;
                $key = "budget:{$budget->id}:{$budget->period}:{$start}";
                $previousLevels = array_filter([75, 90, 100], fn (int $level) => $level >= $threshold);
                $previousIds = array_map(fn (int $level) => $this->eventId($user, "{$key}:{$level}"), $previousLevels);
                if (DB::table('notifications')->whereIn('id', $previousIds)->exists()) {
                    continue;
                }

                $this->notifyInApp($user, "{$key}:{$threshold}", 'budget',
                    "Alcanzaste el {$threshold} % de un presupuesto", $budget->name, route('budgets.index'), $threshold === 100 ? 'high' : 'normal');
            }
        }

        if ($weekly && ($canUsePayments || $canUseBudgets)) {
            $payments = $canUsePayments ? DuePayments::query($user)
                ->whereDate('next_date', '>=', $date)->whereDate('next_date', '<=', $today->addDays(6)->toDateString())->count() : 0;
            $lines = [];
            if ($canUsePayments) {
                $lines[] = 'Pagos programados para esta semana: '.$payments.'.';
            }
            if ($canUseBudgets) {
                $lines[] = 'Presupuestos que alcanzaron al menos el 75 % de su límite: '.$reached->count().'.';
            }
            $this->sendEmail($user, 'weekly:'.$date, new FinanceEmail('Tu resumen semanal de FINANZAS OS', $lines, route('dashboard')));
        }
    }

    private function notifyInApp(User $user, string $key, string $source, string $title, string $message, string $url, string $priority): void
    {
        DB::table('notifications')->insertOrIgnore([
            'id' => $this->eventId($user, $key),
            'type' => FinanceInbox::type($user, $source),
            'notifiable_type' => $user->getMorphClass(),
            'notifiable_id' => $user->id,
            'data' => json_encode(compact('source', 'title', 'message', 'url', 'priority'), JSON_THROW_ON_ERROR),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function sendEmail(User $user, string $key, FinanceEmail $email): void
    {
        $id = $this->eventId($user, 'email:'.$key);
        $deliveries = DB::table('finance_email_deliveries');
        if (! $deliveries->insertOrIgnore(['id' => $id, 'user_id' => $user->id, 'created_at' => now()])) {
            return;
        }

        try {
            $user->notify($email);
        } catch (Throwable $exception) {
            $deliveries->where('id', $id)->delete();
            report($exception);
            $this->deliveryFailed = true;
        }
    }

    private function eventId(User $user, string $key): string
    {
        return Uuid::uuid5(Uuid::NAMESPACE_URL, "finanzas:{$user->client_id}:{$user->id}:{$key}")->toString();
    }
}
