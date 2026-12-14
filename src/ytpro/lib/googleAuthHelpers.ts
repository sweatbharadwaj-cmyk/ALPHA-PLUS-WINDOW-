export type GoogleAuthErrorKind =
  | 'popup-blocked'
  | 'popup-closed'
  | 'unauthorized-domain'
  | 'operation-not-allowed'
  | 'network'
  | 'unknown';

export interface ClassifiedGoogleAuthError {
  kind: GoogleAuthErrorKind;
  code: string;
  message: string;
  canRetry: boolean;
  suggestNewTab: boolean;
}

export function detectInIframe(win: { self?: unknown; top?: unknown } | undefined = typeof window !== 'undefined' ? window : undefined): boolean {
  if (!win) return false;
  try {
    return win.self !== win.top;
  } catch {
    // Cross-origin frame access throws SecurityError -> definitely inside an iframe
    return true;
  }
}

export function buildNewTabSignInUrl(currentHref?: string, modeParam = 'yttv'): string {
  const fallback = currentHref || (typeof window !== 'undefined' ? window.location.href : '/');
  try {
    const url = new URL(fallback);
    if (modeParam) {
      url.searchParams.set('mode', modeParam);
    }
    return url.toString();
  } catch {
    return fallback;
  }
}

export function extractAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  return '';
}

export function classifyGoogleAuthError(
  err: unknown,
  inIframe = detectInIframe(),
  hostname = typeof window !== 'undefined' ? window.location.hostname : 'this site'
): ClassifiedGoogleAuthError {
  const code = extractAuthErrorCode(err);
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (
    code === 'auth/popup-blocked' ||
    lower.includes('popup-blocked') ||
    lower.includes('popup blocked')
  ) {
    return {
      kind: 'popup-blocked',
      code: code || 'auth/popup-blocked',
      message: inIframe
        ? 'This preview frame blocked the Google Sign-In window. Tap "Open in New Tab" below to sign in with Google directly.'
        : 'Your browser blocked the Google Sign-In popup. Allow popups for this site and tap Retry Sign-In.',
      canRetry: true,
      suggestNewTab: true,
    };
  }

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    lower.includes('popup-closed-by-user') ||
    lower.includes('cancelled-popup-request')
  ) {
    return {
      kind: 'popup-closed',
      code: code || 'auth/popup-closed-by-user',
      message: 'Google Sign-In window was closed before completing. Tap Sign in with Google to try again.',
      canRetry: true,
      suggestNewTab: inIframe,
    };
  }

  if (code === 'auth/unauthorized-domain' || lower.includes('unauthorized-domain')) {
    return {
      kind: 'unauthorized-domain',
      code: code || 'auth/unauthorized-domain',
      message: `Domain "${hostname}" is not authorized yet in Firebase Auth. Open the app in its main tab or add this domain in Firebase Console.`,
      canRetry: false,
      suggestNewTab: inIframe,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      kind: 'operation-not-allowed',
      code,
      message: 'Google Sign-In is not enabled in Firebase Authentication settings yet.',
      canRetry: false,
      suggestNewTab: false,
    };
  }

  if (code === 'auth/network-request-failed' || lower.includes('network')) {
    return {
      kind: 'network',
      code: code || 'auth/network-request-failed',
      message: 'Network error while reaching Google Sign-In. Check your connection and retry.',
      canRetry: true,
      suggestNewTab: false,
    };
  }

  return {
    kind: 'unknown',
    code,
    message: inIframe
      ? 'Google Sign-In could not open inside this embedded frame. Use "Open in New Tab" below for direct Google login.'
      : msg || 'Google Sign-In could not complete right now. Please retry.',
    canRetry: true,
    suggestNewTab: inIframe,
  };
}
