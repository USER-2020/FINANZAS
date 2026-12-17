<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\FinancialMovement;
use App\Models\PersonalBudget;
use App\Models\RecurringTransaction;
use App\Models\User;
use App\Notifications\FinanceEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class FinanceRemindersTest extends TestCase
{
    use RefreshDatabase;

    public function test_confirmation_advances_the_schedule_once_and_preserves_the_original_monthly_day(): void
    {
        $this->travelTo(now()->parse('2027-01-31 15:00 UTC'));
        $user = $this->tenantUser();
        $payment = $this->recurring($user, '2027-01-31');
        $data = ['due_date' => '2027-01-31', 'movement_date' => '2027-01-31', 'amount' => '152.50'];
        $url = route('recurring-transactions.confirm', $payment);

        $this->actingAs($user)->post($url, $data)->assertRedirect(route('recurring-transactions.index'));
        $this->post($url, $data)->assertRedirect(route('recurring-transactions.index'));
        $this->assertDatabaseCount('financial_movements', 1);
        $this->assertDatabaseHas('financial_movements', ['user_id' => $user->id, 'amount' => '152.50', 'status' => 'Pagado']);
        $this->assertSame('2027-02-28', $payment->refresh()->next_date->toDateString());

        $this->travelTo(now()->parse('2027-02-28 15:00 UTC'));
        $this->post($url, [...$data, 'due_date' => '2027-02-28', 'movement_date' => '2027-02-28'])->assertSessionHasNoErrors();
        $this->assertSame('2027-03-31', $payment->refresh()->next_date->toDateString());
        $this->assertDatabaseCount('recurring_confirmations', 2);
    }

    public function test_future_or_previous_month_vencimientos_cannot_be_confirmed(): void
    {
        $this->travelTo(now()->parse('2026-12-16 15:00 UTC'));
        $user = $this->tenantUser();
        $future = $this->recurring($user, '2027-01-05');

        $this->actingAs($user)
            ->post(route('recurring-transactions.confirm', $future), [
                'due_date' => '2027-01-05', 'movement_date' => '2026-12-16', 'amount' => '150',
            ])
            ->assertSessionHasErrors('due_date');
    }

    public function test_confirmation_can_link_an_existing_movement_but_cannot_reuse_it_or_access_another_user(): void
    {
        $user = $this->tenantUser();
        $peer = User::factory()->create(['client_id' => $user->client_id]);
        $payment = $this->recurring($user, '2026-12-15');
        $nextPayment = $this->recurring($user, '2026-12-15');
        $movement = FinancialMovement::create([
            'user_id' => $user->id, 'client_id' => $user->client_id, 'concept' => 'Internet',
            'type' => 'Gasto', 'amount' => 100, 'status' => 'Pagado', 'movement_date' => '2026-12-01',
        ]);
        $this->travelTo(now()->parse('2026-12-15 15:00 UTC'));
        $data = ['due_date' => '2026-12-15', 'movement_id' => $movement->id];

        $this->actingAs($peer)->post(route('recurring-transactions.confirm', $payment), $data)->assertNotFound();
        $this->actingAs($user)->post(route('recurring-transactions.confirm', $payment), $data)->assertSessionHasNoErrors();
        $this->post(route('recurring-transactions.confirm', $nextPayment), $data)->assertSessionHasErrors('movement_id');
        $this->assertDatabaseCount('financial_movements', 1);
        $this->assertDatabaseHas('recurring_confirmations', ['recurring_transaction_id' => $payment->id, 'financial_movement_id' => $movement->id]);
    }

    public function test_local_notifications_and_email_are_deduplicated_and_reads_are_private(): void
    {
        $this->travelTo(now()->parse('2026-12-14 13:05 UTC'));
        Notification::fake();
        $user = $this->tenantUser();
        $peer = User::factory()->create(['client_id' => $user->client_id]);
        $this->actingAs($user)->patch(route('profile.finance-preferences.update'), [
            'email_before_due' => true, 'email_on_due' => true, 'weekly_email' => true,
            'budget_alerts' => true, 'timezone' => 'America/Bogota', 'hour' => '08:00',
        ])->assertSessionHasNoErrors();
        $this->recurring($user, '2026-12-14');
        $this->recurring($user, '2026-12-17');
        $this->recurring($peer, '2026-12-17');
        PersonalBudget::create([
            'user_id' => $user->id, 'client_id' => $user->client_id, 'name' => 'Diciembre',
            'amount' => 100, 'period' => 'Mensual', 'start_date' => '2026-12-01', 'status' => 'Activo',
        ]);
        FinancialMovement::create([
            'user_id' => $user->id, 'client_id' => $user->client_id, 'concept' => 'Mercado',
            'type' => 'Gasto', 'amount' => 92, 'status' => 'Pagado', 'movement_date' => '2026-12-10',
        ]);

        $this->artisan('finance:reminders')->assertSuccessful();
        $this->artisan('finance:reminders')->assertSuccessful();

        Notification::assertSentToTimes($user, FinanceEmail::class, 3);
        Notification::assertNotSentTo($peer, FinanceEmail::class);
        $this->assertDatabaseCount('finance_email_deliveries', 3);
        $this->assertCount(3, $user->notifications);
        $this->assertCount(1, $peer->notifications);
        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('duePayments.total', 2)->where('duePayments.today', '2026-12-14')
            ->where('notifications.unread', 3));

        $notice = $user->notifications->first();
        $this->actingAs($peer)->patch(route('notifications.read', $notice->id))->assertNotFound();
        $this->actingAs($user)->patch(route('notifications.read', $notice->id))->assertRedirect();
        $this->assertNotNull($notice->refresh()->read_at);
        $this->patch(route('notifications.read-all'))->assertRedirect();
        $this->assertSame(0, $user->unreadNotifications()->count());
        $this->assertSame(1, $peer->unreadNotifications()->count());
    }

    public function test_restricted_admin_does_not_receive_or_see_payment_alerts(): void
    {
        Notification::fake();
        $this->travelTo(now()->parse('2026-12-14 13:05 UTC'));
        $user = $this->tenantUser();
        $user->assignRole(Role::findOrCreate('admin'));
        $user->menu_access = ['dashboard'];
        $user->finance_preferences = ['email_on_due' => true];
        $user->save();
        $this->recurring($user, '2026-12-14');

        $this->artisan('finance:reminders')->assertSuccessful();
        Notification::assertNothingSent();
        $this->actingAs($user)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('duePayments', null)->where('notifications.unread', 0));
        $this->get(route('recurring-transactions.index'))->assertForbidden();
    }

    private function tenantUser(): User
    {
        $client = Client::create(['name' => 'Hogar', 'slug' => 'hogar']);

        return User::factory()->create(['client_id' => $client->id]);
    }

    private function recurring(User $user, string $date): RecurringTransaction
    {
        return RecurringTransaction::create([
            'client_id' => $user->client_id, 'user_id' => $user->id, 'concept' => 'Internet',
            'type' => 'Gasto', 'amount' => 150, 'frequency' => 'Mensual', 'next_date' => $date, 'status' => 'Activo',
        ]);
    }
}
