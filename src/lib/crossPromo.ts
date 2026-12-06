/**
 * Sibling apps shown in "More from us" and after milestones.
 * Replace URLs with real App Store links + campaign tokens (pt / ct) so installs are attributable.
 * Later: load from remote config so promos can change without a release.
 */
export type PromoApp = { id: string; name: string; tagline: string; url: string; color: string; icon: 'heart' | 'car-sport' | 'body' };

export const SIBLING_APPS: PromoApp[] = [
  { id: 'bindr', name: 'Bindr', tagline: 'From the Trckr team' /* TODO: real tagline */, url: 'https://apps.apple.com/app/id0000000000?ct=trckr', color: '#FF6B9A', icon: 'heart' },
  { id: 'cuvr', name: 'Cuvr', tagline: 'From the Trckr team' /* TODO: real tagline */, url: 'https://apps.apple.com/app/id0000000000?ct=trckr', color: '#9C8CFF', icon: 'body' },
  { id: 'carscene', name: 'CarScene', tagline: 'Car meets and shows near you', url: 'https://carscene.co', color: '#4CC9F0', icon: 'car-sport' },
];

export const LEGAL = {
  terms: 'https://trckr.app/terms',
  privacy: 'https://trckr.app/privacy',
  support: 'mailto:support@trckr.app',
};
