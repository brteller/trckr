<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CommentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'postId' => (string) $this->post_id,
            'author' => new UserResource($this->user),
            'body' => $this->body,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
