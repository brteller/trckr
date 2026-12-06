<?php

namespace App\Support;

/**
 * Server-side text filter for public posts and comments. Mirrors src/lib/moderation.ts in the app.
 * Blocks sourcing/selling talk and contact details (App Store guideline 1.4.3).
 */
final class Moderation
{
    private const PATTERNS = [
        '/\b(dm|pm|message|text|hmu)\s+me\b/i',
        '/\b(selling|for sale|wts|wtb|discount code|promo code|coupon|use code)\b/i',
        '/\b(source|sourcing|vendor|supplier|plug|gr[ae]y ?market|research chem)\w*\b/i',
        '/\b(telegram|whatsapp|wickr|signal app|kik|snap(chat)?)\b/i',
        '/\b(venmo|cash ?app|zelle|paypal|crypto|bitcoin|usdt)\b/i',
        '/(https?:\/\/|www\.)\S+/i',
        '/@[a-z0-9_.]{3,}/i',
        '/\+?\d[\d\s().-]{8,}\d/',
    ];

    public static function violates(?string $text): bool
    {
        if (! $text) {
            return false;
        }
        foreach (self::PATTERNS as $p) {
            if (preg_match($p, $text)) {
                return true;
            }
        }

        return false;
    }

    public const MESSAGE = 'Posts can’t include sourcing, selling, links or contact details. Keep it about your progress.';
}
