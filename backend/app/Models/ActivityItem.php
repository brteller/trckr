<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** In-app activity (likes, comments, follows) shown in the notifications screen. */
class ActivityItem extends Model
{
    protected $table = 'notifications_feed';

    protected $fillable = ['user_id', 'actor_id', 'kind', 'post_id', 'read_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
