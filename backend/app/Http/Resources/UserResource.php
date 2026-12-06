<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Public profile shape. */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name ?: $this->handle,
            'handle' => $this->handle,
            'color' => $this->avatar_color,
            'avatarUrl' => $this->avatarUrl(),
            'bio' => $this->bio,
        ];
    }
}
