<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CoachMessage;
use App\Services\CoachService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CoachController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $messages = CoachMessage::where('user_id', $request->user()->id)->latest('id')->take(60)->get()->reverse()->values();

        return response()->json(['messages' => $messages->map(fn ($m) => ['id' => (string) $m->id, 'role' => $m->role, 'content' => $m->content, 'createdAt' => $m->created_at->toIso8601String()])]);
    }

    public function store(Request $request, CoachService $coach): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->hasPro(), 402, 'Coach is part of Trckr Pro.');
        $data = $request->validate(['message' => ['required', 'string', 'max:1000']]);

        $today = CoachMessage::where('user_id', $user->id)->where('role', 'user')->where('created_at', '>=', now()->startOfDay())->count();
        if ($today >= config('trckr.anthropic.daily_limit')) {
            return response()->json(['message' => 'You’ve hit today’s coach limit. It resets at midnight.'], 429);
        }

        try {
            $reply = $coach->reply($user, $data['message']);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Coach is unavailable right now. Try again in a minute.'], 503);
        }

        return response()->json(['id' => (string) $reply->id, 'role' => 'assistant', 'content' => $reply->content, 'createdAt' => $reply->created_at->toIso8601String()]);
    }

    public function clear(Request $request): JsonResponse
    {
        CoachMessage::where('user_id', $request->user()->id)->delete();

        return response()->json(['ok' => true]);
    }
}
