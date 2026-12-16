<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class DocumentationTest extends TestCase
{
    use RefreshDatabase;

    public function test_documentation_requires_login_and_respects_role_and_menu_access(): void
    {
        $this->get(route('documentation'))->assertRedirect(route('login'));

        $admin = User::factory()->create(['menu_access' => ['dashboard']]);
        $admin->assignRole(Role::findOrCreate('admin'));
        $this->actingAs($admin)->get(route('documentation'))->assertInertia(fn (Assert $page) => $page
            ->component('Documentation')
            ->where('guides.1.id', 'dashboard')
            ->where('guides.1.preview', asset('videos/documentacion/dashboard.jpg'))
            ->where('guide', null)
        );
        $this->get(route('documentation', 'captura'))->assertNotFound();
        $this->get(route('documentation', 'clientes'))->assertNotFound();
        $this->get(route('documentation', 'perfil'))->assertOk();

        $superAdmin = User::factory()->create();
        $superAdmin->assignRole(Role::findOrCreate('super_admin'));
        $this->actingAs($superAdmin)->get(route('documentation', 'clientes'))->assertInertia(fn (Assert $page) => $page
            ->component('Documentation')
            ->where('guide.id', 'clientes')
            ->where('guide.video', asset('videos/documentacion/clientes.mp4'))
            ->where('guide.preview', asset('videos/documentacion/clientes.jpg'))
        );
        $this->get(route('documentation', 'dashboard'))->assertNotFound();

        $clientUser = User::factory()->create();
        $this->actingAs($clientUser)->get(route('documentation', 'recurrentes'))->assertOk();
        $this->get(route('documentation', 'usuarios-cliente'))->assertNotFound();
    }
}
