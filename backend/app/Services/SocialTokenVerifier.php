<?php

namespace App\Services;

use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Verifies Sign in with Apple and Google identity tokens against the providers' public keys. */
class SocialTokenVerifier
{
    /** @return array{sub:string,email:?string} */
    public function apple(string $idToken): array
    {
        $claims = $this->decode($idToken, 'https://appleid.apple.com/auth/keys', 'jwks.apple');
        if (($claims->iss ?? null) !== 'https://appleid.apple.com') {
            throw new RuntimeException('Bad issuer');
        }
        $this->assertAudience($claims, config('trckr.apple.audiences'));

        return ['sub' => $claims->sub, 'email' => $claims->email ?? null];
    }

    /** @return array{sub:string,email:?string,name:?string} */
    public function google(string $idToken): array
    {
        $claims = $this->decode($idToken, 'https://www.googleapis.com/oauth2/v3/certs', 'jwks.google');
        if (! in_array($claims->iss ?? null, ['https://accounts.google.com', 'accounts.google.com'], true)) {
            throw new RuntimeException('Bad issuer');
        }
        $this->assertAudience($claims, config('trckr.google.client_ids'));

        return ['sub' => $claims->sub, 'email' => $claims->email ?? null, 'name' => $claims->name ?? null];
    }

    private function decode(string $jwt, string $jwksUrl, string $cacheKey): object
    {
        $jwks = Cache::remember($cacheKey, now()->addHours(6), fn () => Http::timeout(10)->get($jwksUrl)->throw()->json());
        JWT::$leeway = 60;

        return JWT::decode($jwt, JWK::parseKeySet($jwks, 'RS256'));
    }

    private function assertAudience(object $claims, array $allowed): void
    {
        $aud = (array) ($claims->aud ?? []);
        if (! array_intersect($aud, $allowed)) {
            throw new RuntimeException('Bad audience');
        }
    }
}
