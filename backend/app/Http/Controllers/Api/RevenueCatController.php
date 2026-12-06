<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;

/**
 * RevenueCat keeps entitlements; Trckr mirrors "pro" on the user so the API can gate Coach and posting.
 * The app sets RevenueCat's appUserID to the Trckr user id.
 */
class RevenueCatController extends Controller
{
    public function webhook(Request $request): JsonResponse
    {
        $secret = config('trckr.revenuecat.webhook_secret');
        abort_unless($secret && hash_equals('Bearer '.$secret, (string) $request->header('Authorization')), 401);

        $event = $request->input('event', []);
        $ids = array_filter([$event['app_user_id'] ?? null, ...($event['aliases'] ?? [])]);
        $user = User::whereIn('id', array_filter($ids, 'is_numeric'))->first();
        if (! $user) {
            return response()->json(['ok' => true]);
        }
        $this->refresh($user);

        return response()->json(['ok' => true]);
    }

    /** App calls this after a purchase or restore so the server picks up Pro right away. */
    public function refreshMe(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->refresh($user);

        return response()->json(['isPro' => $user->fresh()->hasPro()]);
    }

    private function refresh(User $user): void
    {
        $key = config('trckr.revenuecat.api_key');
        if (! $key) {
            return;
        }
        $res = Http::withToken($key)->timeout(10)->get("https://api.revenuecat.com/v1/subscribers/{$user->id}");
        if (! $res->ok()) {
            return;
        }
        $ent = $res->json('subscriber.entitlements.'.config('trckr.revenuecat.entitlement'));
        $expires = $ent['expires_date'] ?? null;
        $active = $ent && (! $expires || Carbon::parse($expires)->isFuture());
        $user->forceFill(['is_pro' => $active, 'pro_expires_at' => $expires ? Carbon::parse($expires) : null])->save();
    }
}
