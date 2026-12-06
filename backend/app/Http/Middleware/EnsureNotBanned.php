<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class EnsureNotBanned
{
    public function handle(Request $request, Closure $next)
    {
        if ($request->user()?->banned_at) {
            $token = $request->user()->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }
            abort(403, 'This account has been suspended.');
        }

        return $next($request);
    }
}
