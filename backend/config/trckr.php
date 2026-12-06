<?php

return [
    // Disk for user media. "public" on shared hosting; switch to "s3" on AWS with no code changes.
    'media_disk' => env('TRCKR_MEDIA_DISK', 'public'),

    'apple' => [
        // Bundle id (native) and Services id (web) accepted as the token audience.
        'audiences' => array_filter(explode(',', env('APPLE_AUDIENCES', 'app.trckr.ios'))),
    ],

    'google' => [
        'client_ids' => array_filter(explode(',', env('GOOGLE_CLIENT_IDS', ''))),
    ],

    'revenuecat' => [
        'webhook_secret' => env('REVENUECAT_WEBHOOK_SECRET'),
        'api_key' => env('REVENUECAT_SECRET_API_KEY'),
        'entitlement' => env('REVENUECAT_ENTITLEMENT', 'pro'),
    ],

    'anthropic' => [
        'api_key' => env('ANTHROPIC_API_KEY'),
        'model' => env('ANTHROPIC_MODEL', 'claude-opus-5-5'),
        'daily_limit' => (int) env('COACH_DAILY_LIMIT', 30),
    ],

    'expo_push_url' => 'https://exp.host/--/api/v2/push/send',

    // Posts are hidden for review after this many reports.
    'auto_hide_reports' => 3,
];
