<?php

use App\Models\Post;
use App\Models\User;

it('creates a post and shows it in the feed', function () {
    $u = User::factory()->create();
    $this->actingAs($u)->postJson('/api/v1/posts', ['caption' => '20 lb down!', 'weightChangeKg' => -9.1, 'milestone' => '20 lb down'])
        ->assertCreated()->assertJsonPath('data.author.handle', $u->handle);
    foreach (['trending', 'mine', 'following'] as $tab) {
        $this->actingAs($u)->getJson("/api/v1/posts?tab={$tab}")->assertOk()->assertJsonCount(1, 'data');
    }
});

it('blocks sourcing and contact details', function (string $caption) {
    $u = User::factory()->create();
    $this->actingAs($u)->postJson('/api/v1/posts', ['caption' => $caption])->assertUnprocessable();
})->with(['DM me for a source', 'selling vials cheap', 'hit me on telegram', 'check www.shop.com', 'call 555-123-4567']);

it('toggles likes, counts comments and notifies the author', function () {
    $author = User::factory()->create();
    $fan = User::factory()->create();
    $post = Post::create(['user_id' => $author->id, 'caption' => 'hi']);

    $this->actingAs($fan)->postJson("/api/v1/posts/{$post->id}/like")->assertJson(['liked' => true, 'likes' => 1]);
    $this->actingAs($fan)->postJson("/api/v1/posts/{$post->id}/comments", ['body' => 'Great work'])->assertCreated();
    $this->actingAs($fan)->getJson("/api/v1/posts/{$post->id}")->assertJsonPath('data.likedByMe', true)->assertJsonPath('data.comments', 1);
    $this->actingAs($fan)->postJson("/api/v1/posts/{$post->id}/like")->assertJson(['liked' => false, 'likes' => 0]);
    $this->actingAs($author)->getJson('/api/v1/activity')->assertJsonPath('unread', 2);
});

it('auto-hides a post after three reports', function () {
    $post = Post::create(['user_id' => User::factory()->create()->id, 'caption' => 'x']);
    foreach (User::factory()->count(3)->create() as $r) {
        $this->actingAs($r)->postJson("/api/v1/posts/{$post->id}/report", ['reason' => 'selling'])->assertOk();
    }
    expect($post->fresh()->hidden_at)->not->toBeNull();
});

it('hides blocked users both ways', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    Post::create(['user_id' => $b->id, 'caption' => 'b post']);
    $this->actingAs($a)->postJson("/api/v1/users/{$b->id}/block")->assertOk();
    $this->actingAs($a)->getJson('/api/v1/posts')->assertJsonCount(0, 'data');
    $this->actingAs($b)->getJson("/api/v1/users/{$a->id}")->assertNotFound();
});

it('follows and fills the following tab', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    Post::create(['user_id' => $b->id, 'caption' => 'b post']);
    $this->actingAs($a)->getJson('/api/v1/posts?tab=following')->assertJsonCount(0, 'data');
    $this->actingAs($a)->postJson("/api/v1/users/{$b->id}/follow")->assertJson(['following' => true]);
    $this->actingAs($a)->getJson('/api/v1/posts?tab=following')->assertJsonCount(1, 'data');
});

it('lets only the author or an admin delete a post', function () {
    $post = Post::create(['user_id' => User::factory()->create()->id, 'caption' => 'x']);
    $this->actingAs(User::factory()->create())->deleteJson("/api/v1/posts/{$post->id}")->assertForbidden();
    $this->actingAs(User::factory()->create(['is_admin' => true]))->deleteJson("/api/v1/posts/{$post->id}")->assertOk();
});
