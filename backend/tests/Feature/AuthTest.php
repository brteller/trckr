<?php

use App\Models\Post;
use App\Models\User;

it('registers, returns a token and the profile', function () {
    $res = $this->postJson('/api/v1/auth/register', ['name' => 'Alex Smith', 'email' => 'Alex@Example.com', 'password' => 'secret123'])
        ->assertCreated()
        ->assertJsonPath('user.email', 'alex@example.com')
        ->assertJsonPath('user.isPro', false);

    expect($res->json('token'))->toBeString();
    expect(User::first()->handle)->toBe('alexsmith');
});

it('rejects a duplicate email and a short password', function () {
    User::factory()->create(['email' => 'a@b.com']);
    $this->postJson('/api/v1/auth/register', ['name' => 'X', 'email' => 'a@b.com', 'password' => 'short'])
        ->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);
});

it('logs in with the right password only', function () {
    User::factory()->create(['email' => 'a@b.com', 'password' => 'secret123']);
    $this->postJson('/api/v1/auth/login', ['email' => 'a@b.com', 'password' => 'nope'])->assertUnprocessable();
    $this->postJson('/api/v1/auth/login', ['email' => 'A@b.com', 'password' => 'secret123'])->assertOk()->assertJsonStructure(['token', 'user']);
});

it('blocks banned accounts', function () {
    $u = User::factory()->create(['banned_at' => now()]);
    $this->actingAs($u)->getJson('/api/v1/me')->assertForbidden();
});

it('updates the profile and keeps handles unique', function () {
    $a = User::factory()->create(['handle' => 'taken']);
    $b = User::factory()->create();
    $this->actingAs($b)->patchJson('/api/v1/me', ['handle' => 'taken'])->assertUnprocessable();
    $this->actingAs($b)->patchJson('/api/v1/me', ['handle' => 'fresh_one', 'bio' => 'hi'])->assertOk()->assertJsonPath('data.handle', 'fresh_one');
});

it('deletes the account and everything with it', function () {
    $u = User::factory()->create();
    $this->actingAs($u)->postJson('/api/v1/posts', ['caption' => 'week 1'])->assertCreated();
    $this->actingAs($u)->deleteJson('/api/v1/me')->assertOk();
    expect(User::count())->toBe(0)->and(Post::count())->toBe(0);
});
