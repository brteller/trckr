<?php

use App\Models\User;
use Illuminate\Support\Str;

it('round-trips records and resolves conflicts last-write-wins', function () {
    $u = User::factory()->create();
    $id = (string) Str::uuid();

    $this->actingAs($u)->postJson('/api/v1/sync', ['changes' => [
        ['id' => $id, 'type' => 'protocol', 'updatedAt' => '2026-12-01T10:00:00Z', 'data' => ['name' => 'Semaglutide', 'dose' => 0.25]],
    ]])->assertOk()->assertJsonCount(1, 'records');

    // Older write is ignored
    $this->actingAs($u)->postJson('/api/v1/sync', ['changes' => [
        ['id' => $id, 'type' => 'protocol', 'updatedAt' => '2026-11-30T10:00:00Z', 'data' => ['name' => 'Old']],
    ]])->assertOk()->assertJsonPath('records.0.data.name', 'Semaglutide');

    // Newer write wins, deletes propagate
    $res = $this->actingAs($u)->postJson('/api/v1/sync', ['changes' => [
        ['id' => $id, 'type' => 'protocol', 'updatedAt' => '2026-12-02T10:00:00Z', 'deleted' => true],
    ]])->assertOk();
    expect($res->json('records.0.deleted'))->toBeTrue()->and($res->json('records.0.data.name'))->toBe('Semaglutide');
});

it('only returns the caller’s records and changes since the cursor', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    $this->actingAs($a)->postJson('/api/v1/sync', ['changes' => [['id' => (string) Str::uuid(), 'type' => 'weight', 'updatedAt' => now()->toIso8601String(), 'data' => ['kg' => 90]]]]);
    $cursor = $this->actingAs($b)->postJson('/api/v1/sync', [])->assertJsonCount(0, 'records')->json('cursor');
    $this->travel(5)->seconds();
    $this->actingAs($b)->postJson('/api/v1/sync', ['changes' => [['id' => (string) Str::uuid(), 'type' => 'weight', 'updatedAt' => now()->toIso8601String(), 'data' => ['kg' => 80]]]]);
    $this->travel(5)->seconds();
    $this->actingAs($b)->postJson('/api/v1/sync', ['since' => now()->toIso8601String()])->assertJsonCount(0, 'records');
    $this->actingAs($b)->postJson('/api/v1/sync', ['since' => $cursor])->assertJsonCount(1, 'records');
});

it('rejects unknown record types', function () {
    $u = User::factory()->create();
    $this->actingAs($u)->postJson('/api/v1/sync', ['changes' => [['id' => (string) Str::uuid(), 'type' => 'evil', 'updatedAt' => now()->toIso8601String()]]])->assertUnprocessable();
});
