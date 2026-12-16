<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use App\Services\PersonalFinance\FinancePreferences;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => session('status'),
            'financePreferences' => $request->user()->isSuperAdmin() ? null : FinancePreferences::for($request->user()),
        ]);
    }

    public function updateFinancePreferences(Request $request): RedirectResponse
    {
        abort_if($request->user()->isSuperAdmin(), 403);

        $request->user()->finance_preferences = $request->validate([
            'email_before_due' => ['required', 'boolean'],
            'email_on_due' => ['required', 'boolean'],
            'weekly_email' => ['required', 'boolean'],
            'budget_alerts' => ['required', 'boolean'],
            'timezone' => ['required', 'timezone'],
            'hour' => ['required', 'date_format:H:i'],
        ]);
        $request->user()->save();

        return Redirect::route('profile.edit')->with('success', 'Preferencias de notificaciones guardadas.');
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        return Redirect::route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
