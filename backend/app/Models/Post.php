<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Post extends Model
{
    protected $fillable = ['user_id', 'caption', 'photo_path', 'weight_change_kg', 'weeks', 'streak', 'compounds', 'milestone'];

    protected function casts(): array
    {
        return ['compounds' => 'array', 'weight_change_kg' => 'float', 'hidden_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function photoUrl(): ?string
    {
        return $this->photo_path ? Storage::disk(config('trckr.media_disk'))->url($this->photo_path) : null;
    }
}
