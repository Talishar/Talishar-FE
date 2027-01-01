import { useCookieString } from 'utils/cookieStore';

export const DISABLE_PITCH_ANIMATION_COOKIE = 'disablePitchAnimation';

export const usePitchAnimationOff = () =>
  useCookieString(DISABLE_PITCH_ANIMATION_COOKIE) === 'true';
