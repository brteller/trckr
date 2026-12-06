<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PostResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'author' => new UserResource($this->user),
            'createdAt' => $this->created_at->toIso8601String(),
            'caption' => $this->caption,
            'photoUri' => $this->photoUrl(),
            'weightChangeKg' => $this->weight_change_kg,
            'weeks' => $this->weeks,
            'streak' => $this->streak,
            'compounds' => $this->compounds,
            'milestone' => $this->milestone,
            'likes' => $this->like_count,
            'comments' => $this->comment_count,
            'likedByMe' => (bool) ($this->liked_by_me ?? false),
        ];
    }
}
