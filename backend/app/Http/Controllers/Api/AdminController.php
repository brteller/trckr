<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PostResource;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Moderation endpoints for admins (is_admin). Same model as Bindr/CarScene admin tooling. */
class AdminController extends Controller
{
    public function overview(): JsonResponse
    {
        return response()->json([
            'users' => User::count(),
            'pro' => User::where('is_pro', true)->count(),
            'postsToday' => Post::where('created_at', '>=', now()->startOfDay())->count(),
            'openReports' => Report::whereNull('resolved_at')->count(),
            'hiddenPosts' => Post::whereNotNull('hidden_at')->count(),
        ]);
    }

    public function reports(): JsonResponse
    {
        $reports = Report::whereNull('resolved_at')->latest()->limit(100)->get()->groupBy('post_id');
        $posts = Post::with('user')->whereIn('id', $reports->keys()->filter())->get()->keyBy('id');

        return response()->json($reports->map(fn ($rs, $postId) => [
            'post' => isset($posts[$postId]) ? new PostResource($posts[$postId]) : null,
            'hidden' => (bool) ($posts[$postId]->hidden_at ?? false),
            'reasons' => $rs->pluck('reason')->countBy(),
            'reportIds' => $rs->pluck('id'),
        ])->values());
    }

    public function resolve(Request $request): JsonResponse
    {
        $data = $request->validate(['reportIds' => ['required', 'array'], 'action' => ['required', 'in:dismiss,remove,ban']]);
        $reports = Report::whereIn('id', $data['reportIds'])->get();
        foreach ($reports->pluck('post_id')->filter()->unique() as $postId) {
            $post = Post::find($postId);
            if (! $post) {
                continue;
            }
            match ($data['action']) {
                'dismiss' => $post->forceFill(['hidden_at' => null, 'report_count' => 0])->save(),
                'remove' => $post->delete(),
                'ban' => tap($post->user)->forceFill(['banned_at' => now()])->save() && $post->user->tokens()->delete() && $post->delete(),
            };
        }
        Report::whereIn('id', $data['reportIds'])->update(['resolved_at' => now()]);

        return response()->json(['ok' => true]);
    }

    public function ban(Request $request, User $user): JsonResponse
    {
        abort_if($user->is_admin, 422);
        $user->forceFill(['banned_at' => $request->boolean('unban') ? null : now()])->save();
        if (! $request->boolean('unban')) {
            $user->tokens()->delete();
            $user->posts()->update(['hidden_at' => now()]);
        }

        return response()->json(['ok' => true]);
    }
}
