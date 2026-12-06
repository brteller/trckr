/**
 * Client-side pre-check for feed posts and comments. The server re-checks (see supabase/schema.sql).
 * Blocks sourcing/selling talk and contact handles, which keep the feed App Store safe (guideline 1.4.3).
 */
const BLOCKED: RegExp[] = [
  /\b(dm|pm|message|text|hmu)\s+me\b/i,
  /\b(selling|for sale|wts|wtb|discount code|promo code|coupon|use code)\b/i,
  /\b(source|sourcing|vendor|supplier|plug|grey ?market|gray ?market|research chem)\w*\b/i,
  /\b(telegram|whatsapp|wickr|signal app|kik|snap(chat)?)\b/i,
  /\b(venmo|cash ?app|zelle|paypal|crypto|bitcoin|usdt)\b/i,
  /(https?:\/\/|www\.)\S+/i,
  /@[a-z0-9_.]{3,}/i,
  /\+?\d[\d\s().-]{8,}\d/,
];

export function moderateText(text: string): { ok: true } | { ok: false; reason: string } {
  const t = text.trim();
  if (!t) return { ok: true };
  for (const r of BLOCKED) {
    if (r.test(t)) {
      return { ok: false, reason: 'Posts can’t include sourcing, selling, links or contact details. Keep it about your progress.' };
    }
  }
  return { ok: true };
}
