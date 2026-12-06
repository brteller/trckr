<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Record;
use App\Support\RecordTypes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Offline-first sync. The client pushes changed records and pulls everything changed since its cursor.
 * Conflicts resolve last-write-wins on the client's updatedAt.
 */
class SyncController extends Controller
{
    public function sync(Request $request): JsonResponse
    {
        $data = $request->validate([
            'since' => ['nullable', 'date'],
            'changes' => ['array', 'max:1000'],
            'changes.*.id' => ['required', 'uuid'],
            'changes.*.type' => ['required', Rule::in(RecordTypes::ALL)],
            'changes.*.updatedAt' => ['required', 'date'],
            'changes.*.deleted' => ['boolean'],
            'changes.*.data' => ['nullable', 'array'],
        ]);
        $user = $request->user();
        $now = now();

        DB::transaction(function () use ($data, $user) {
            foreach ($data['changes'] ?? [] as $c) {
                $clientTime = Carbon::parse($c['updatedAt']);
                $existing = Record::where('user_id', $user->id)->where('id', $c['id'])->first();
                if ($existing && $existing->client_updated_at->gte($clientTime)) {
                    continue; // server copy is newer
                }
                $attrs = [
                    'type' => $c['type'],
                    'data' => $c['data'] ?? ($existing?->data ?? []),
                    'client_updated_at' => $clientTime,
                    'deleted_at' => ! empty($c['deleted']) ? $clientTime : null,
                ];
                if ($existing) {
                    Record::where('user_id', $user->id)->where('id', $c['id'])->update([...$attrs, 'data' => json_encode($attrs['data']), 'updated_at' => now()]);
                } else {
                    Record::create(['id' => $c['id'], 'user_id' => $user->id, ...$attrs]);
                }
            }
        });

        $query = Record::where('user_id', $user->id);
        if (! empty($data['since'])) {
            $query->where('updated_at', '>', Carbon::parse($data['since'])->subSeconds(2));
        }
        $records = $query->orderBy('updated_at')->limit(5000)->get()->map(fn (Record $r) => [
            'id' => $r->id,
            'type' => $r->type,
            'data' => $r->data,
            'updatedAt' => $r->client_updated_at->toIso8601ZuluString('millisecond'),
            'deleted' => $r->deleted_at !== null,
        ]);

        return response()->json(['cursor' => $now->toIso8601ZuluString('millisecond'), 'records' => $records]);
    }

    /** Uploads a private progress photo; returns a path the client stores in its photo record. */
    public function photo(Request $request): JsonResponse
    {
        $request->validate(['photo' => ['required', 'image', 'max:12288']]);
        $path = $request->file('photo')->store("records/{$request->user()->id}", 'local');

        return response()->json(['path' => $path, 'url' => route('media.private', ['path' => $path])]);
    }

    /** Streams a private photo to its owner only. */
    public function showPhoto(Request $request, string $path)
    {
        abort_unless(str_starts_with($path, "records/{$request->user()->id}/"), 404);
        abort_unless(Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, max-age=86400']);
    }
}
