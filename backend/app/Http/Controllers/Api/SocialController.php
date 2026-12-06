<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\ActivityItem;
use App\Models\User;
use App\Services\PushService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SocialController extends Controller
{
    public function profile(Request $request, User $user): JsonResponse
    {
        $me = $request->user();
        abort_if($user->banned_at || in_array($user->id, $me->blockedIds()), 404);

        return response()->json([
            'user' => new UserResource($user),
            'followers' => $user->followers()->count(),
            'following' => $user->following()->count(),
            'posts' => $user->posts()->whereNull('hidden_at')->count(),
            'isFollowing' => $me->following()->whereKey($user->id)->exists(),
            'isMe' => $me->id === $user->id,
        ]);
    }

    public function follow(Request $request, User $user, PushService $push): JsonResponse
    {
        $me = $request->user();
        abort_if($me->id === $user->id, 422);
        $exists = DB::table('follows')->where(['follower_id' => $me->id, 'followee_id' => $user->id])->exists();
        if ($exists) {
            DB::table('follows')->where(['follower_id' => $me->id, 'followee_id' => $user->id])->delete();
        } else {
            DB::table('follows')->insert(['follower_id' => $me->id, 'followee_id' => $user->id, 'created_at' => now()]);
            ActivityItem::create(['user_id' => $user->id, 'actor_id' => $me->id, 'kind' => 'follow']);
            $push->toUser($user->id, $me->name ?: '@'.$me->handle, 'started following you', ['kind' => 'follow', 'userId' => (string) $me->id]);
        }

        return response()->json(['following' => ! $exists]);
    }

    public function block(Request $request, User $user): JsonResponse
    {
        $me = $request->user();
        abort_if($me->id === $user->id, 422);
        DB::table('blocks')->insertOrIgnore(['blocker_id' => $me->id, 'blocked_id' => $user->id, 'created_at' => now()]);
        DB::table('follows')->where(['follower_id' => $me->id, 'followee_id' => $user->id])->delete();
        DB::table('follows')->where(['follower_id' => $user->id, 'followee_id' => $me->id])->delete();

        return response()->json(['ok' => true]);
    }

    public function unblock(Request $request, User $user): JsonResponse
    {
        DB::table('blocks')->where(['blocker_id' => $request->user()->id, 'blocked_id' => $user->id])->delete();

        return response()->json(['ok' => true]);
    }

    public function blocked(Request $request)
    {
        return UserResource::collection($request->user()->blocked()->get());
    }

    public function search(Request $request)
    {
        $q = trim((string) $request->query('q'));
        if (mb_strlen($q) < 2) {
            return UserResource::collection(collect());
        }
        $blocked = $request->user()->blockedIds();

        return UserResource::collection(
            User::whereNull('banned_at')->whereNotIn('id', $blocked)
                ->where(fn ($w) => $w->where('handle', 'like', "%{$q}%")->orWhere('name', 'like', "%{$q}%"))
                ->limit(20)->get()
        );
    }

    public function activity(Request $request): JsonResponse
    {
        $me = $request->user();
        $items = ActivityItem::with('actor')->where('user_id', $me->id)->whereNotIn('actor_id', $me->blockedIds())->latest()->limit(50)->get();
        $unread = $items->whereNull('read_at')->count();
        ActivityItem::where('user_id', $me->id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json([
            'unread' => $unread,
            'items' => $items->map(fn ($i) => [
                'id' => (string) $i->id,
                'kind' => $i->kind,
                'postId' => $i->post_id ? (string) $i->post_id : null,
                'actor' => new UserResource($i->actor),
                'createdAt' => $i->created_at->toIso8601String(),
                'read' => $i->read_at !== null,
            ]),
        ]);
    }

    public function unread(Request $request): JsonResponse
    {
        return response()->json(['unread' => ActivityItem::where('user_id', $request->user()->id)->whereNull('read_at')->count()]);
    }
}
