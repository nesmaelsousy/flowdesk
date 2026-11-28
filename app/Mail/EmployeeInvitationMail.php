<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class EmployeeInvitationMail extends Mailable
{
    public function __construct(public string $setupUrl) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Set up your FlowDesk account');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.employee-invitation');
    }
}
