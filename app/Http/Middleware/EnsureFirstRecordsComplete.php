<?php

namespace App\Http\Middleware;

use App\Support\FirstRecords;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFirstRecordsComplete
{
    public function handle(Request $request, Closure $next): Response
    {
        $pending = FirstRecords::pending($request->user());

        if ($pending !== []
            && $request->isMethodSafe()
            && ! $request->routeIs('dashboard', 'first-records.close', 'documentation', 'blog', 'blog.article')
            && ! $request->boolean('onboarding')
            && ! str_contains((string) $request->headers->get('referer'), 'onboarding=1')) {
            return redirect()->route('dashboard');
        }

        return $next($request);
    }
}
