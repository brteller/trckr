<?php

namespace App\Services;

use App\Models\PushToken;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** Sends push notifications through Expo's push service. Fails quietly: push is best-effort. */
class PushService
{
    public function toUser(int $userId, string $title, string $body, array $data = []): void
    {
        $tokens = PushToken::where('user_id', $userId)->pluck('token');
        if ($tokens->isEmpty()) {
            return;
        }
        $messages = $tokens->map(fn ($t) => ['to' => $t, 'title' => $title, 'body' => $body, 'data' => $data, 'sound' => 'default'])->values()->all();
        try {
            $res = Http::timeout(8)->acceptJson()->post(config('trckr.expo_push_url'), $messages)->json('data', []);
            foreach ($res as $i => $ticket) {
                if (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered') {
                    PushToken::where('token', $messages[$i]['to'])->delete();
                }
            }
        } catch (\Throwable $e) {
            Log::warning('push failed', ['error' => $e->getMessage()]);
        }
    }
}
