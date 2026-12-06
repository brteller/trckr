# Trckr: Peptide & GLP-1 Tracker

React Native + Expo (SDK 58, Expo Router, TypeScript). Dark, premium MVP for logging peptide and GLP-1 doses, reminders, supply, progress, and a community progress feed.

## Run it

```bash
npm install
npx expo start          # Expo Go works for most screens (paywall runs in preview mode)
npx expo start --web    # quick look in a browser
```

Notifications and real purchases need a development build:

```bash
npx eas-cli@latest build --profile development --platform ios
```

## Config

Copy `.env.example` to `.env`. Everything is optional:

| Variable | Without it |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Feed runs locally with demo posts |
| `EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY` | Paywall runs in preview mode and unlocks Pro locally |

### Supabase

1. Create a project, enable **Anonymous sign-ins** (Auth > Providers).
2. Create a public storage bucket `post-photos`.
3. Run `supabase/schema.sql` in the SQL editor.

### RevenueCat / App Store Connect

Entitlement `pro`. Offerings `default` (yearly offer, monthly, weekly) and `exit` (exit yearly). Product ids and prices are in `src/lib/purchases.ts`:

| Product | Price |
| --- | --- |
| `trckr_pro_weekly` | $7.99 / week |
| `trckr_pro_monthly` | $12.99 / month |
| `trckr_pro_yearly` | $69.99 / year (anchor) |
| `trckr_pro_yearly_offer` | $49.99 / year, 3-day free trial |
| `trckr_pro_yearly_exit` | $29.99 / year, exit offer |

## Structure

```
src/app            routes (Expo Router)
  (tabs)/          Today, Protocols, Progress, Feed, You
  onboarding.tsx   quiz -> disclaimer -> "building your plan" -> paywall
  paywall.tsx      plans + one-time exit offer
src/components     ui kit, charts, post card, brand mark
src/lib            schedule math, reminders, purchases, feed, moderation
src/store          zustand store persisted to AsyncStorage (all health data stays on device)
src/data           compound library (education only), demo feed posts
supabase/          feed schema, RLS, moderation triggers
```

## App Store notes

- No reconstitution or dose calculator anywhere (Guideline 1.4.2). Users enter their own doses.
- No drug brand names in metadata. Medical disclaimer in onboarding, library and profile.
- Feed has report, block, auto-hide after 3 reports, and a sourcing/contact filter on client and server (Guideline 1.2, 1.4.3).
- In-app account and data deletion in Profile.
- Remove `src/data/seedFeed.ts` demo posts before launch.
