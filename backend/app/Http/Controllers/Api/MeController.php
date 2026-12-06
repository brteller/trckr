<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MeResource;
use App\Models\PushToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MeController extends Controller
{
    public function show(Request $request): MeResource
    {
        return new MeResource($request->user());
    }

    public function update(Request $request): MeResource
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:60'],
            'handle' => ['sometimes', 'string', 'min:3', 'max:20', 'regex:/^[a-z0-9_]+$/', Rule::unique('users', 'handle')->ignore($user->id)],
            'bio' => ['sometimes', 'nullable', 'string', 'max:160'],
            'color' => ['sometimes', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'email' => ['sometimes', 'email', Rule::unique('users', 'email')->ignore($user->id)],
        ]);
        if (isset($data['color'])) {
            $data['avatar_color'] = $data['color'];
            unset($data['color']);
        }
        $user->fill($data)->save();

        return new MeResource($user);
    }

    public function avatar(Request $request): MeResource
    {
        $request->validate(['photo' => ['required', 'image', 'max:8192']]);
        $user = $request->user();
        $disk = Storage::disk(config('trckr.media_disk'));
        if ($user->avatar_path) {
            $disk->delete($user->avatar_path);
        }
        $user->forceFill(['avatar_path' => $request->file('photo')->store('avatars', config('trckr.media_disk'))])->save();

        return new MeResource($user);
    }

    public function password(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'current' => [$user->password ? 'required' : 'nullable', 'string'],
            'password' => ['required', 'string', 'min:8'],
        ]);
        if ($user->password && ! Hash::check($data['current'], $user->password)) {
            throw ValidationException::withMessages(['current' => 'Current password is incorrect.']);
        }
        $user->forceFill(['password' => $data['password']])->save();

        return response()->json(['ok' => true]);
    }

    public function pushToken(Request $request): JsonResponse
    {
        $data = $request->validate(['token' => ['required', 'string', 'max:255'], 'platform' => ['required', 'in:ios,android,web']]);
        PushToken::updateOrCreate(['token' => $data['token']], ['user_id' => $request->user()->id, 'platform' => $data['platform']]);

        return response()->json(['ok' => true]);
    }

    /** Permanently deletes the account and every record, post and photo (App Store requirement). */
    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $disk = Storage::disk(config('trckr.media_disk'));
        foreach ($user->posts()->whereNotNull('photo_path')->pluck('photo_path') as $path) {
            $disk->delete($path);
        }
        if ($user->avatar_path) {
            $disk->delete($user->avatar_path);
        }
        Storage::disk('local')->deleteDirectory("records/{$user->id}");
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['ok' => true]);
    }
}
