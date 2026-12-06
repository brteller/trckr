<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Record extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'user_id', 'type', 'data', 'client_updated_at', 'deleted_at'];

    protected function casts(): array
    {
        return ['data' => 'array', 'client_updated_at' => 'datetime', 'deleted_at' => 'datetime'];
    }
}
