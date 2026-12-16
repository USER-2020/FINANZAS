<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class FinanceEmail extends Notification
{
    public function __construct(
        private string $subject,
        private array $lines,
        private string $url,
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $message = (new MailMessage)->subject($this->subject)->greeting('Hola,');
        foreach ($this->lines as $line) {
            $message->line($line);
        }

        return $message->action('Abrir FINANZAS OS', $this->url)
            ->line('Puedes cambiar estos avisos desde las preferencias de tu perfil.');
    }
}
