<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use App\Support\FirstRecords;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class FirstRecordsTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_tenant_can_start_the_guide_and_move_past_records_already_saved(): void
    {
        $client = Client::create(['name' => 'Demo', 'slug' => 'demo']);
        $user = User::factory()->create(['client_id' => $client->id]);

        $this->post(route('login'), ['email' => $user->email, 'password' => 'password'])->assertRedirect(route('dashboard'));
        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('firstRecords', ['financial-movements', 'budgets', 'savings-goals', 'recurring-transactions']));

        $form = route('financial-movements.index', ['create' => 1, 'onboarding' => 1, 'type' => 'Gasto']);
        $this->from($form)->post(route('financial-movements.store'), [
            'concept' => 'Mercado', 'type' => 'Gasto', 'amount' => 25000,
            'movement_date' => '2026-12-15', 'status' => 'Pagado',
        ])->assertSessionHasNoErrors()->assertRedirect($form);
        $this->assertDatabaseHas('financial_movements', ['user_id' => $user->id, 'client_id' => $client->id, 'concept' => 'Mercado']);
        $this->get($form)->assertInertia(fn (Assert $page) => $page
            ->where('firstRecords', ['budgets', 'savings-goals', 'recurring-transactions']));
    }

    public function test_the_guide_respects_module_permissions_and_stays_dismissed(): void
    {
        $client = Client::create(['name' => 'Demo', 'slug' => 'demo']);
        $user = User::factory()->create(['client_id' => $client->id, 'menu_access' => ['dashboard', 'budgets']]);
        $user->assignRole(Role::findOrCreate('admin'));

        $this->actingAs($user)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('firstRecords', ['budgets']));
        $this->post(route('first-records.close'))->assertStatus(422);
        $this->assertSame(0, $user->tourCompletions()->where('tour_key', FirstRecords::KEY)->count());
    }

    public function test_new_super_admin_is_guided_to_create_a_client(): void
    {
        $user = User::factory()->create();
        $user->assignRole(Role::findOrCreate('super_admin'));

        $this->actingAs($user)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('firstRecords', ['clients']));
    }
}
