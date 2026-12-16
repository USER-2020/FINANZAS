<?php

namespace App\Http\Controllers;

use App\Services\PersonalFinance\FinanceInbox;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function read(Request $request, string $notification): RedirectResponse
    {
        FinanceInbox::query($request->user())->whereKey($notification)->firstOrFail()->markAsRead();

        return back();
    }

    public function readAll(Request $request): RedirectResponse
    {
        FinanceInbox::query($request->user())->whereNull('read_at')->update(['read_at' => now()]);

        return back();
    }
}
