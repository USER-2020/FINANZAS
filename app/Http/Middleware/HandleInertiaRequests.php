<?php

namespace App\Http\Middleware;

use App\Support\Navigation;
use App\Support\FirstRecords;
use App\Services\PersonalFinance\FinanceInbox;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): string|null
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => fn () => $request->user()
                    ? $request->user()->loadMissing(['client:id,name', 'roles:id,name'])
                    : null,
                'navigation' => fn () => Navigation::forUser($request->user()),
            ],
            'notifications' => fn () => FinanceInbox::for($request->user()),
            'firstRecords' => fn () => $request->routeIs('dashboard') || $request->boolean('onboarding')
                ? FirstRecords::pending($request->user())
                : [],
            'firstRecordsClosed' => fn () => (bool) $request->session()->get('firstRecordsClosed'),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'status' => fn () => $request->session()->get('status'),
            ],
            'tourCompletions' => fn () => $request->user()
                ? $request->user()->tourCompletions()->get(['tour_key', 'version', 'completed_at'])
                : [],
        ];
    }
}
