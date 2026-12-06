<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MeResource;
use App\Models\User;
use App\Services\SocialTokenVerifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    private const COLORS = ['#6EF2C0', '#9C8CFF', '#4CC9F0', '#FFC65C', '#FF8FB1', '#B6F36E'];

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', PasswordRule::min(8)],
            'device' => ['nullable', 'string', 'max:60'],
        ]);
        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => $data['password'],
            'handle' => User::uniqueHandle($data['name']),
            'avatar_color' => self::COLORS[array_rand(self::COLORS)],
        ]);

        return $this->issue($user, $data['device'] ?? 'app', 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device' => ['nullable', 'string', 'max:60'],
        ]);
        $user = User::where('email', strtolower($data['email']))->first();
        if (! $user || ! $user->password || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'That email and password don’t match.']);
        }

        return $this->issue($user, $data['device'] ?? 'app');
    }

    public function apple(Request $request, SocialTokenVerifier $verifier): JsonResponse
    {
        $data = $request->validate(['identityToken' => ['required', 'string'], 'name' => ['nullable', 'string', 'max:60'], 'device' => ['nullable', 'string', 'max:60']]);
        try {
            $claims = $verifier->apple($data['identityToken']);
        } catch (\Throwable) {
            throw ValidationException::withMessages(['identityToken' => 'Apple sign-in failed. Please try again.']);
        }

        return $this->social('apple_sub', $claims['sub'], $claims['email'], $data['name'] ?? null, $data['device'] ?? 'app');
    }

    public function google(Request $request, SocialTokenVerifier $verifier): JsonResponse
    {
        $data = $request->validate(['idToken' => ['required', 'string'], 'device' => ['nullable', 'string', 'max:60']]);
        try {
            $claims = $verifier->google($data['idToken']);
        } catch (\Throwable) {
            throw ValidationException::withMessages(['idToken' => 'Google sign-in failed. Please try again.']);
        }

        return $this->social('google_sub', $claims['sub'], $claims['email'], $claims['name'], $data['device'] ?? 'app');
    }

    public function forgot(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);
        Password::sendResetLink(['email' => strtolower($request->string('email'))]);

        // Same answer either way so emails can't be enumerated.
        return response()->json(['message' => 'If that email has an account, a reset link is on its way.']);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json(['ok' => true]);
    }

    private function social(string $column, string $sub, ?string $email, ?string $name, string $device): JsonResponse
    {
        $user = User::where($column, $sub)->first();
        if (! $user && $email) {
            $user = User::where('email', strtolower($email))->first();
            $user?->forceFill([$column => $sub])->save();
        }
        $created = false;
        if (! $user) {
            $base = $name ?: ($email ? strstr($email, '@', true) : 'trckr');
            $user = User::create([
                'name' => $name ?? '',
                'email' => $email ? strtolower($email) : null,
                'handle' => User::uniqueHandle($base),
                'avatar_color' => self::COLORS[array_rand(self::COLORS)],
            ]);
            $user->forceFill([$column => $sub, 'email_verified_at' => $email ? now() : null])->save();
            $created = true;
        }

        return $this->issue($user, $device, $created ? 201 : 200);
    }

    private function issue(User $user, string $device, int $status = 200): JsonResponse
    {
        if ($user->banned_at) {
            throw ValidationException::withMessages(['email' => 'This account has been suspended.']);
        }
        $token = $user->createToken($device)->plainTextToken;

        return response()->json(['token' => $token, 'user' => new MeResource($user)], $status);
    }
}
