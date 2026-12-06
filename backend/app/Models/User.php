<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['name', 'handle', 'email', 'password', 'apple_sub', 'google_sub', 'avatar_color', 'avatar_path', 'bio'];

    protected $hidden = ['password', 'remember_token', 'apple_sub', 'google_sub'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'pro_expires_at' => 'datetime',
            'banned_at' => 'datetime',
            'password' => 'hashed',
            'is_pro' => 'boolean',
            'is_admin' => 'boolean',
        ];
    }

    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    public function records(): HasMany
    {
        return $this->hasMany(Record::class);
    }

    public function following(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'follower_id', 'followee_id');
    }

    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'followee_id', 'follower_id');
    }

    public function blocked(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'blocks', 'blocker_id', 'blocked_id');
    }

    public function hasPro(): bool
    {
        return $this->is_pro && (! $this->pro_expires_at || $this->pro_expires_at->isFuture());
    }

    public function avatarUrl(): ?string
    {
        return $this->avatar_path ? Storage::disk(config('trckr.media_disk'))->url($this->avatar_path) : null;
    }

    /** Ids of users this user blocked or was blocked by. */
    public function blockedIds(): array
    {
        return \DB::table('blocks')->where('blocker_id', $this->id)->pluck('blocked_id')
            ->merge(\DB::table('blocks')->where('blocked_id', $this->id)->pluck('blocker_id'))
            ->unique()->values()->all();
    }

    public static function uniqueHandle(string $base): string
    {
        $base = Str::of($base)->lower()->replaceMatches('/[^a-z0-9_]/', '')->limit(20, '')->value() ?: 'trckr';
        $handle = $base;
        while (static::where('handle', $handle)->exists()) {
            $handle = $base.random_int(10, 9999);
        }

        return $handle;
    }
}
