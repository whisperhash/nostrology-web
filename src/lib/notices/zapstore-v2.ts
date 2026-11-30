// Dismissal state for the Zapstore v2 notice, shown above /zapstore and /zapstore/leaderboards
// while their metrics are being aligned with Zapstore v2.
//
// Design points, since each is easy to get subtly wrong:
//
//  1. The dismissal is stored ONCE, under a single key, and read by the Zapstore shell layout both
//     pages share - so dismissing on /zapstore also silences it on /zapstore/leaderboards. Nothing
//     is scoped per route.
//
//  2. What is persisted is the dismissal INSTANT, not a boolean, so the 7-day window is derived at
//     read time and the notice comes back on its own once it has passed. A boolean would need a
//     separate expiry record (or a sweep) to ever come back.
//
//  3. The key carries the notice's id (`zapstore-v2`). A DIFFERENT notice gets a new id, so everyone
//     sees its text once rather than inheriting a dismissal of this one. Rewording this notice keeps
//     the id, so a dismissal already given still counts.
//
// Deliberately free of `$app/*` / `$env/*` imports so it stays a pure, unit-testable module (see
// zapstore-v2.test.ts); the component owns the clock and the DOM. Guards use `typeof window` so it
// is safe under SSR.

/** localStorage key holding the dismissal instant (epoch ms, as a string). */
export const ZAPSTORE_V2_NOTICE_KEY = 'notice:zapstore-v2:dismissed-at';

/** How long a dismissal is honored: 7 x 24 hours. */
export const ZAPSTORE_V2_NOTICE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * True when the notice was dismissed less than `ZAPSTORE_V2_NOTICE_TTL_MS` ago and so must stay
 * hidden. Never throws.
 *
 * An elapsed time outside `[0, TTL)` counts as NOT dismissed. That covers the ordinary expiry
 * (elapsed >= TTL) and also a stored instant in the future - which a backwards clock adjustment
 * can produce, and which would otherwise hide the notice for far longer than the intended week.
 */
export function isDismissed(now: number = Date.now()): boolean {
	if (typeof window === 'undefined') return false;
	let raw: string | null;
	try {
		raw = window.localStorage.getItem(ZAPSTORE_V2_NOTICE_KEY);
	} catch {
		// Storage unavailable (private mode, storage disabled). Fail OPEN - i.e. show the notice.
		// It tells the reader the figures may move, so the safe failure is showing it again, not
		// suppressing it.
		return false;
	}
	if (raw === null) return false;
	const dismissedAt = Number(raw);
	if (!Number.isFinite(dismissedAt)) return false; // tampered or foreign value
	const elapsed = now - dismissedAt;
	return elapsed >= 0 && elapsed < ZAPSTORE_V2_NOTICE_TTL_MS;
}

/**
 * Record a dismissal at `now`, starting a fresh 7-day window. Never throws. Overwrites any
 * previous instant, so the window restarts on every dismissal.
 */
export function dismiss(now: number = Date.now()): void {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(now));
	} catch {
		// Storage unavailable - the dismissal holds for this page view only, which is the best that
		// can be done without persistence.
	}
}
