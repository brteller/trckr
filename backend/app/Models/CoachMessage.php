<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CoachMessage extends Model
{
    protected $fillable = ['user_id', 'role', 'content', 'input_tokens', 'output_tokens'];
}
