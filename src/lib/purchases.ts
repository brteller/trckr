import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * RevenueCat wrapper. Real purchases run in dev/production builds when an API key is set.
 * On web, in Expo Go, or with no key, it falls back to a local preview mode so the paywall still works.
 *
 * App Store Connect / Play products (mirror Stackr+ US ladder):
 *   trckr_pro_weekly        $7.99 / week
 *   trckr_pro_monthly       $12.99 / month
 *   trckr_pro_yearly        $69.99 / year  (anchor)
 *   trckr_pro_yearly_offer  $49.99 / year, 3-day free trial (hero)
 *   trckr_pro_yearly_exit   $29.99 / year  (exit offer, "exit" offering)
 * RevenueCat entitlement id: "pro". Offerings: "default", "exit".
 */
export const ENTITLEMENT = 'pro';

export type Plan = {
  id: string;
  title: string;
  price: string;
  period: 'week' | 'month' | 'year';
  perWeek?: string;
  trialDays?: number;
  anchorPrice?: string;
  badge?: string;
  /** opaque handle for RevenueCat package */
  pkg?: unknown;
};

export const PREVIEW_PLANS: Plan[] = [
  { id: 'trckr_pro_yearly_offer', title: 'Yearly', price: '$49.99', period: 'year', perWeek: '$0.96', trialDays: 3, anchorPrice: '$69.99', badge: 'Best value' },
  { id: 'trckr_pro_monthly', title: 'Monthly', price: '$12.99', period: 'month', perWeek: '$3.00' },
  { id: 'trckr_pro_weekly', title: 'Weekly', price: '$7.99', period: 'week' },
];

export const PREVIEW_EXIT_PLAN: Plan = {
  id: 'trckr_pro_yearly_exit',
  title: 'Yearly',
  price: '$29.99',
  period: 'year',
  perWeek: '$0.58',
  anchorPrice: '$69.99',
  badge: '57% off',
};

const apiKey = Platform.select({ ios: process.env.EXPO_PUBLIC_RC_IOS_KEY, android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY });
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const previewMode = Platform.OS === 'web' || isExpoGo || !apiKey;

let RC: any = null;
function rc() {
  if (previewMode) return null;
  // Loaded lazily so web and Expo Go never touch the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!RC) RC = require('react-native-purchases').default;
  return RC;
}

export async function initPurchases(appUserId?: string): Promise<void> {
  const P = rc();
  if (!P) return;
  P.configure({ apiKey, appUserID: appUserId });
}

export async function checkPro(): Promise<boolean | null> {
  const P = rc();
  if (!P) return null;
  const info = await P.getCustomerInfo();
  return Boolean(info.entitlements.active[ENTITLEMENT]);
}

function periodOf(id: string): Plan['period'] {
  if (id.includes('week')) return 'week';
  if (id.includes('month')) return 'month';
  return 'year';
}

export async function getPlans(offering: 'default' | 'exit' = 'default'): Promise<Plan[]> {
  const P = rc();
  if (!P) return offering === 'exit' ? [PREVIEW_EXIT_PLAN] : PREVIEW_PLANS;
  const offerings = await P.getOfferings();
  const o = offering === 'exit' ? offerings.all.exit : offerings.current;
  if (!o) return offering === 'exit' ? [PREVIEW_EXIT_PLAN] : PREVIEW_PLANS;
  return o.availablePackages.map((pkg: any) => {
    const prod = pkg.product;
    const period = periodOf(prod.identifier);
    const weeks = period === 'year' ? 52 : period === 'month' ? 4.33 : 1;
    const preview = [...PREVIEW_PLANS, PREVIEW_EXIT_PLAN].find((x) => x.id === prod.identifier);
    return {
      id: prod.identifier,
      title: period === 'year' ? 'Yearly' : period === 'month' ? 'Monthly' : 'Weekly',
      price: prod.priceString,
      period,
      perWeek: period === 'week' ? undefined : `${prod.currencyCode === 'USD' ? '$' : ''}${(prod.price / weeks).toFixed(2)}`,
      trialDays: prod.introPrice?.price === 0 ? prod.introPrice.periodNumberOfUnits : undefined,
      anchorPrice: preview?.anchorPrice,
      badge: preview?.badge,
      pkg,
    } satisfies Plan;
  });
}

/** Returns true when the user now has Pro. Throws on real errors; returns false on user cancel. */
export async function purchase(plan: Plan): Promise<boolean> {
  const P = rc();
  if (!P) return true; // preview mode unlocks locally
  try {
    const { customerInfo } = await P.purchasePackage(plan.pkg);
    return Boolean(customerInfo.entitlements.active[ENTITLEMENT]);
  } catch (e: unknown) {
    if ((e as { userCancelled?: boolean }).userCancelled) return false;
    throw e;
  }
}

export async function restore(): Promise<boolean> {
  const P = rc();
  if (!P) return false;
  const info = await P.restorePurchases();
  return Boolean(info.entitlements.active[ENTITLEMENT]);
}
