<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** The signed-in user's own account. */
class MeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            ...(new UserResource($this->resource))->toArray($request),
            'email' => $this->email,
            'isPro' => $this->hasPro(),
            'proExpiresAt' => $this->pro_expires_at?->toIso8601String(),
            'isAdmin' => (bool) $this->is_admin,
            'hasPassword' => $this->password !== null,
            'providers' => array_values(array_filter(['apple' => $this->apple_sub ? 'apple' : null, 'google' => $this->google_sub ? 'google' : null])),
            'followers' => $this->followers()->count(),
            'following' => $this->following()->count(),
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
