<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommentResource;
use App\Http\Resources\PostResource;
use App\Models\ActivityItem;
use App\Models\Comment;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use App\Services\PushService;
use App\Support\Moderation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class FeedController extends Controller
{
    public function __construct(private PushService $push) {}

    private function base(User $me): Builder
    {
        return Post::query()
            ->with('user')
            ->whereNull('hidden_at')
            ->whereHas('user', fn ($q) => $q->whereNull('banned_at'))
            ->whereNotIn('user_id', $me->blockedIds())
            ->select('posts.*')
            ->selectRaw('exists(select 1 from post_likes pl where pl.post_id = posts.id and pl.user_id = ?) as liked_by_me', [$me->id]);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $me = $request->user();
        $tab = $request->query('tab', 'trending');
        $q = $this->base($me);

        if ($tab === 'following') {
            $ids = $me->following()->pluck('users.id')->push($me->id);
            $q->whereIn('user_id', $ids)->latest();
        } elseif ($tab === 'mine') {
            $q->where('user_id', $me->id)->latest();
        } elseif ($tab === 'user') {
            $q->where('user_id', (int) $request->query('user'))->latest();
        } else {
            // Trending: engagement decayed by age, computed in PHP so it runs the same on MySQL and SQLite.
            $posts = $q->where('posts.created_at', '>=', now()->subDays(14))->latest()->limit(300)->get()
                ->sortByDesc(fn (Post $p) => ($p->like_count + 2 * $p->comment_count + 1) / pow(max(0, now()->diffInMinutes($p->created_at, true)) / 60 + 2, 1.3))
                ->values();
            $page = max(1, (int) $request->query('page', 1));

            return PostResource::collection($posts->forPage($page, 20)->values());
        }

        return PostResource::collection($q->simplePaginate(20));
    }

    public function show(Request $request, Post $post): PostResource
    {
        $found = $this->base($request->user())->whereKey($post->id)->firstOrFail();

        return new PostResource($found);
    }

    public function store(Request $request): PostResource
    {
        $me = $request->user();
        $data = $request->validate([
            'caption' => ['nullable', 'string', 'max:500'],
            'photo' => ['nullable', 'image', 'max:12288'],
            'weightChangeKg' => ['nullable', 'numeric', 'between:-200,200'],
            'weeks' => ['nullable', 'integer', 'between:0,520'],
            'streak' => ['nullable', 'integer', 'between:0,5000'],
            'compounds' => ['nullable', 'array', 'max:12'],
            'compounds.*' => ['string', 'max:40'],
            'milestone' => ['nullable', 'string', 'max:60'],
        ]);
        if (Moderation::violates($data['caption'] ?? null) || Moderation::violates($data['milestone'] ?? null)) {
            throw ValidationException::withMessages(['caption' => Moderation::MESSAGE]);
        }
        if (empty($data['caption']) && empty($data['milestone']) && ! $request->hasFile('photo')) {
            throw ValidationException::withMessages(['caption' => 'Add a caption, milestone or photo.']);
        }
        $recent = Post::where('user_id', $me->id)->where('created_at', '>=', now()->subHour())->count();
        if ($recent >= 10) {
            throw ValidationException::withMessages(['caption' => 'You’re posting a lot. Try again in a bit.']);
        }

        $post = Post::create([
            'user_id' => $me->id,
            'caption' => $data['caption'] ?? '',
            'photo_path' => $request->hasFile('photo') ? $request->file('photo')->store('posts', config('trckr.media_disk')) : null,
            'weight_change_kg' => $data['weightChangeKg'] ?? null,
            'weeks' => $data['weeks'] ?? null,
            'streak' => $data['streak'] ?? null,
            'compounds' => $data['compounds'] ?? null,
            'milestone' => $data['milestone'] ?? null,
        ]);

        return new PostResource($post->load('user'));
    }

    public function destroy(Request $request, Post $post): JsonResponse
    {
        abort_unless($post->user_id === $request->user()->id || $request->user()->is_admin, 403);
        if ($post->photo_path) {
            Storage::disk(config('trckr.media_disk'))->delete($post->photo_path);
        }
        $post->delete();

        return response()->json(['ok' => true]);
    }

    public function like(Request $request, Post $post): JsonResponse
    {
        $me = $request->user();
        $liked = DB::transaction(function () use ($me, $post) {
            $deleted = DB::table('post_likes')->where(['post_id' => $post->id, 'user_id' => $me->id])->delete();
            if ($deleted) {
                $post->decrement('like_count');

                return false;
            }
            DB::table('post_likes')->insert(['post_id' => $post->id, 'user_id' => $me->id, 'created_at' => now()]);
            $post->increment('like_count');

            return true;
        });
        if ($liked && $post->user_id !== $me->id) {
            $this->notify($post->user_id, $me, 'like', $post->id, 'liked your post');
        }

        return response()->json(['liked' => $liked, 'likes' => $post->fresh()->like_count]);
    }

    public function comments(Request $request, Post $post): AnonymousResourceCollection
    {
        $blocked = $request->user()->blockedIds();

        return CommentResource::collection(
            $post->comments()->with('user')->whereNull('hidden_at')->whereNotIn('user_id', $blocked)->oldest()->limit(200)->get()
        );
    }

    public function comment(Request $request, Post $post): CommentResource
    {
        $me = $request->user();
        $data = $request->validate(['body' => ['required', 'string', 'max:300']]);
        if (Moderation::violates($data['body'])) {
            throw ValidationException::withMessages(['body' => Moderation::MESSAGE]);
        }
        $comment = Comment::create(['post_id' => $post->id, 'user_id' => $me->id, 'body' => trim($data['body'])]);
        $post->increment('comment_count');
        if ($post->user_id !== $me->id) {
            $this->notify($post->user_id, $me, 'comment', $post->id, 'commented: '.mb_strimwidth($comment->body, 0, 60, '…'));
        }

        return new CommentResource($comment->load('user'));
    }

    public function deleteComment(Request $request, Comment $comment): JsonResponse
    {
        abort_unless($comment->user_id === $request->user()->id || $request->user()->is_admin, 403);
        $comment->post()->decrement('comment_count');
        $comment->delete();

        return response()->json(['ok' => true]);
    }

    public function report(Request $request, Post $post): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'in:selling,nudity,harassment,medical,spam,other']]);
        $created = Report::firstOrCreate(
            ['reporter_id' => $request->user()->id, 'post_id' => $post->id],
            ['reason' => $data['reason'], 'reported_user_id' => $post->user_id],
        )->wasRecentlyCreated;
        if ($created) {
            $post->increment('report_count');
            if ($post->report_count >= config('trckr.auto_hide_reports')) {
                $post->forceFill(['hidden_at' => now()])->save();
            }
        }

        return response()->json(['ok' => true]);
    }

    private function notify(int $userId, User $actor, string $kind, ?int $postId, string $text): void
    {
        ActivityItem::create(['user_id' => $userId, 'actor_id' => $actor->id, 'kind' => $kind, 'post_id' => $postId]);
        $this->push->toUser($userId, $actor->name ?: '@'.$actor->handle, $text, ['postId' => $postId ? (string) $postId : null, 'kind' => $kind]);
    }
}
