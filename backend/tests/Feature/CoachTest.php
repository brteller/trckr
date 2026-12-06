<?php

use App\Models\User;
use App\Services\CoachService;

it('requires Pro', function () {
    $this->actingAs(User::factory()->create())->postJson('/api/v1/coach', ['message' => 'hi'])->assertStatus(402);
});

it('fails gracefully when not configured', function () {
    config(['trckr.anthropic.api_key' => null]);
    $this->actingAs(User::factory()->pro()->create())->postJson('/api/v1/coach', ['message' => 'How am I doing?'])->assertStatus(503);
});

it('builds context from synced records', function () {
    $u = User::factory()->create();
    $this->actingAs($u)->postJson('/api/v1/sync', ['changes' => [
        ['id' => (string) Str::uuid(), 'type' => 'protocol', 'updatedAt' => now()->toIso8601String(), 'data' => ['id' => 'p1', 'name' => 'Tirzepatide', 'dose' => 5, 'unit' => 'mg', 'active' => true]],
        ['id' => (string) Str::uuid(), 'type' => 'weight', 'updatedAt' => now()->toIso8601String(), 'data' => ['kg' => 100, 'date' => now()->subWeek()->toIso8601String()]],
        ['id' => (string) Str::uuid(), 'type' => 'weight', 'updatedAt' => now()->toIso8601String(), 'data' => ['kg' => 97, 'date' => now()->toIso8601String()]],
    ]]);
    $ctx = app(CoachService::class)->context($u);
    expect($ctx)->toContain('Tirzepatide')->toContain('latest 97.0 kg');
});
