<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $fillable = ['reporter_id', 'post_id', 'comment_id', 'reported_user_id', 'reason'];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }
}
