<?php

namespace Database\Seeders;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Local development data: an admin, a demo account and a lively community feed.
 * Never run against production (php artisan db:seed refuses there without --force).
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(['email' => 'admin@trckr.test'], [
            'name' => 'Trckr Team', 'handle' => 'trckr', 'password' => 'password', 'avatar_color' => '#6EF2C0', 'is_admin' => true,
        ]);
        $demo = User::updateOrCreate(['email' => 'demo@trckr.test'], [
            'name' => 'Demo', 'handle' => 'demo', 'password' => 'password', 'avatar_color' => '#9C8CFF',
        ]);

        $people = [
            ['Maya R.', 'mayaresets', '#FF8FB1', 'Week 12. Protein first, every meal.'],
            ['Jordan K.', 'jk_lifts', '#4CC9F0', 'Rehabbing a shoulder, logging everything.'],
            ['Priya S.', 'priya_moves', '#FFC65C', 'Slow and steady. Down 31 lb.'],
            ['Chris D.', 'chrisd', '#B6F36E', 'Dad, runner, data nerd.'],
            ['Ana L.', 'ana.longevity', '#9C8CFF', 'Sleep, strength, consistency.'],
        ];
        $users = collect($people)->map(fn ($p) => User::updateOrCreate(['handle' => $p[1]], [
            'name' => $p[0], 'email' => $p[1].'@trckr.test', 'password' => 'password', 'avatar_color' => $p[2], 'bio' => $p[3],
        ]));

        if (Post::count() > 0) {
            return;
        }

        $posts = [
            [0, 3, 'Week 12 check-in. Protein at every meal has been the game changer. Energy is back and the scale finally moved past my plateau.', -9.1, 12, 34, '20 lb down', 128, 14],
            [1, 9, 'Shoulder finally feels normal pressing overhead again. Logging everything so I can show my PT the timeline.', null, 6, 21, null, 46, 5],
            [2, 20, 'Six months in. Not the fastest journey but my labs and my knees are both thanking me.', -14.1, 26, 92, 'Six months strong', 311, 40],
            [3, 30, 'Tip: set your reminder 30 minutes after you usually wake up. My streak went from 4 days to 40.', null, null, 40, '40-day streak', 87, 9],
            [4, 52, 'First month done. Sleep score up, resting heart rate down. Small wins count.', null, 4, 28, 'First month', 64, 7],
        ];
        foreach ($posts as [$u, $hoursAgo, $caption, $kg, $weeks, $streak, $milestone, $likes, $comments]) {
            $post = Post::create([
                'user_id' => $users[$u]->id, 'caption' => $caption, 'weight_change_kg' => $kg, 'weeks' => $weeks,
                'streak' => $streak, 'milestone' => $milestone, 'like_count' => $likes, 'comment_count' => 0,
            ]);
            $post->forceFill(['created_at' => now()->subHours($hoursAgo)])->save();
            foreach ($users->except($u)->take(2) as $c) {
                Comment::create(['post_id' => $post->id, 'user_id' => $c->id, 'body' => collect(['So proud of you!', 'This is the motivation I needed today.', 'Huge. Keep going!', 'Love the consistency.'])->random()]);
                $post->increment('comment_count');
            }
        }

        foreach ($users->take(3) as $u) {
            DB::table('follows')->insertOrIgnore(['follower_id' => $demo->id, 'followee_id' => $u->id, 'created_at' => now()]);
        }
    }
}
