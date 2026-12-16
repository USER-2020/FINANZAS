<?php

namespace Tests\Feature;

use App\Mail\UserWelcomeMail;
use App\Models\Client;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class UserWelcomeMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_creating_an_access_sends_credentials_to_the_new_user(): void
    {
        Mail::fake();
        Role::create(['name' => 'admin']);
        Role::create(['name' => 'contador']);

        $client = Client::create([
            'name' => 'Espacio Personal',
            'slug' => 'espacio-personal',
            'status' => 'Activo',
        ]);
        $admin = User::factory()->create(['client_id' => $client->id]);
        $admin->assignRole('admin');

        $response = $this->actingAs($admin)->post(route('users.store'), [
            'name' => 'Ana Pérez',
            'email' => 'ana@ejemplo.test',
            'status' => 'Activo',
            'password' => 'Password123!',
            'role' => 'contador',
            'department_ids' => [],
        ]);

        $response->assertSessionHas('success', 'Usuario creado. Correo de bienvenida enviado.');
        $user = User::where('email', 'ana@ejemplo.test')->firstOrFail();

        $this->assertTrue(Hash::check('Password123!', $user->password));
        Mail::assertSent(UserWelcomeMail::class, function (UserWelcomeMail $mail) use ($user, $client): bool {
            return $mail->hasTo('ana@ejemplo.test')
                && $mail->user->is($user)
                && $mail->client->is($client)
                && $mail->roleLabel === 'Contador'
                && $mail->plainPassword === 'Password123!';
        });
    }
}
