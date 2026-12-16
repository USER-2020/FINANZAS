<?php

namespace App\Http\Middleware;

use App\Support\Navigation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMenuAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || $user->isSuperAdmin() || ! $user->hasRole('admin')) {
            return $next($request);
        }

        $module = Navigation::matchTenantModuleForPath($request->path());

        if (! $module) {
            return $next($request);
        }

        // El onboarding necesita crear la categoría base aunque el administrador
        // todavía no tenga ese módulo visible en su menú.
        if ($request->boolean('onboarding') || str_contains((string) $request->headers->get('referer'), 'onboarding=1')) {
            return $next($request);
        }

        abort_unless(
            in_array($module['key'], $user->allowedMenuModules(), true),
            403,
            'No tienes acceso a este modulo.',
        );

        return $next($request);
    }
}
