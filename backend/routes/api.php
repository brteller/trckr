<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CoachController;
use App\Http\Controllers\Api\FeedController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\RevenueCatController;
use App\Http\Controllers\Api\SocialController;
use App\Http\Controllers\Api\SyncController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::middleware('throttle:10,1')->group(function () {
        Route::post('auth/register', [AuthController::class, 'register']);
        Route::post('auth/login', [AuthController::class, 'login']);
        Route::post('auth/apple', [AuthController::class, 'apple']);
        Route::post('auth/google', [AuthController::class, 'google']);
        Route::post('auth/forgot', [AuthController::class, 'forgot']);
    });

    Route::post('webhooks/revenuecat', [RevenueCatController::class, 'webhook']);

    Route::middleware(['auth:sanctum', 'not-banned', 'throttle:240,1'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);

        Route::get('me', [MeController::class, 'show']);
        Route::patch('me', [MeController::class, 'update']);
        Route::post('me/avatar', [MeController::class, 'avatar']);
        Route::post('me/password', [MeController::class, 'password']);
        Route::post('me/push-token', [MeController::class, 'pushToken']);
        Route::post('me/subscription/refresh', [RevenueCatController::class, 'refreshMe']);
        Route::delete('me', [MeController::class, 'destroy']);

        Route::post('sync', [SyncController::class, 'sync']);
        Route::post('media/private', [SyncController::class, 'photo']);
        Route::get('media/private/{path}', [SyncController::class, 'showPhoto'])->where('path', '.*')->name('media.private');

        Route::get('posts', [FeedController::class, 'index']);
        Route::post('posts', [FeedController::class, 'store'])->middleware('throttle:20,1');
        Route::get('posts/{post}', [FeedController::class, 'show']);
        Route::delete('posts/{post}', [FeedController::class, 'destroy']);
        Route::post('posts/{post}/like', [FeedController::class, 'like']);
        Route::get('posts/{post}/comments', [FeedController::class, 'comments']);
        Route::post('posts/{post}/comments', [FeedController::class, 'comment'])->middleware('throttle:30,1');
        Route::delete('comments/{comment}', [FeedController::class, 'deleteComment']);
        Route::post('posts/{post}/report', [FeedController::class, 'report']);

        Route::get('users/search', [SocialController::class, 'search']);
        Route::get('users/{user}', [SocialController::class, 'profile']);
        Route::post('users/{user}/follow', [SocialController::class, 'follow']);
        Route::post('users/{user}/block', [SocialController::class, 'block']);
        Route::delete('users/{user}/block', [SocialController::class, 'unblock']);
        Route::get('blocked', [SocialController::class, 'blocked']);
        Route::get('activity', [SocialController::class, 'activity']);
        Route::get('activity/unread', [SocialController::class, 'unread']);

        Route::get('coach', [CoachController::class, 'index']);
        Route::post('coach', [CoachController::class, 'store'])->middleware('throttle:10,1');
        Route::delete('coach', [CoachController::class, 'clear']);

        Route::middleware('admin')->prefix('admin')->group(function () {
            Route::get('overview', [AdminController::class, 'overview']);
            Route::get('reports', [AdminController::class, 'reports']);
            Route::post('reports/resolve', [AdminController::class, 'resolve']);
            Route::post('users/{user}/ban', [AdminController::class, 'ban']);
        });
    });
});
