<?php

namespace App\Mail;

use App\Models\Client;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class UserWelcomeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public ?Client $client,
        public string $roleLabel,
        public string $plainPassword,
    ) {
    }

    public function build(): static
    {
        return $this->subject('Bienvenido a Finanzas OS')
            // Reutiliza el template de bienvenida ya usado al crear clientes.
            ->view('emails.client-welcome')
            ->with([
                'loginUrl' => route('login'),
                'admin' => $this->user,
            ]);
    }
}
