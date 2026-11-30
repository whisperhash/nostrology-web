import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { installStorage } from '$lib/testing/mem-storage';
import { ZAPSTORE_V2_NOTICE_KEY, ZAPSTORE_V2_NOTICE_TTL_MS, dismiss, isDismissed } from './zapstore-v2';

const T0 = 1_800_000_000_000; // fixed "now" - the module never reads a clock it isn't given

describe('Zapstore v2 notice dismissal', () => {
	beforeEach(() => {
		// Real (empty) storage per test - the env's stub has no getItem/setItem.
		installStorage();
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("stores the dismissal under the notice's own id", () => {
		expect(ZAPSTORE_V2_NOTICE_KEY).toBe('notice:zapstore-v2:dismissed-at');
	});

	it('is not dismissed when nothing was ever stored', () => {
		expect(isDismissed(T0)).toBe(false);
	});

	it('is dismissed immediately after dismiss()', () => {
		dismiss(T0);
		expect(window.localStorage.getItem(ZAPSTORE_V2_NOTICE_KEY)).toBe(String(T0));
		expect(isDismissed(T0)).toBe(true);
	});

	it('stays dismissed for just under the full 7 x 24 hours', () => {
		dismiss(T0);
		expect(ZAPSTORE_V2_NOTICE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
		expect(isDismissed(T0 + ZAPSTORE_V2_NOTICE_TTL_MS - 1)).toBe(true);
	});

	it('shows again exactly at the 7-day boundary and after', () => {
		dismiss(T0);
		expect(isDismissed(T0 + ZAPSTORE_V2_NOTICE_TTL_MS)).toBe(false);
		expect(isDismissed(T0 + ZAPSTORE_V2_NOTICE_TTL_MS * 3)).toBe(false);
	});

	it('restarts the window when dismissed again after expiry', () => {
		dismiss(T0);
		const later = T0 + ZAPSTORE_V2_NOTICE_TTL_MS + 60_000; // expired, the notice is showing again
		expect(isDismissed(later)).toBe(false);

		dismiss(later);
		expect(isDismissed(later)).toBe(true);
		expect(isDismissed(later + ZAPSTORE_V2_NOTICE_TTL_MS - 1)).toBe(true);
		expect(isDismissed(later + ZAPSTORE_V2_NOTICE_TTL_MS)).toBe(false);
	});

	it('ignores a stored instant in the future (backwards clock adjustment)', () => {
		dismiss(T0 + 1);
		expect(isDismissed(T0)).toBe(false);
		dismiss(T0 + ZAPSTORE_V2_NOTICE_TTL_MS);
		expect(isDismissed(T0)).toBe(false);
	});

	it('ignores a non-numeric stored value', () => {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, 'yesterday');
		expect(isDismissed(T0)).toBe(false);
	});

	it('defaults to the real clock when no instant is passed', () => {
		vi.spyOn(Date, 'now').mockReturnValue(T0);
		dismiss();
		expect(window.localStorage.getItem(ZAPSTORE_V2_NOTICE_KEY)).toBe(String(T0));
		expect(isDismissed()).toBe(true);
	});

	it('fails open (shows the notice) when localStorage throws', () => {
		const storage = installStorage();
		storage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(T0)); // dismissed - but unreadable
		vi.spyOn(storage, 'getItem').mockImplementation(() => {
			throw new Error('storage disabled'); // private mode / storage blocked
		});
		expect(isDismissed(T0)).toBe(false);
	});

	it('does not throw when localStorage refuses a write', () => {
		const storage = installStorage();
		vi.spyOn(storage, 'setItem').mockImplementation(() => {
			throw new Error('quota exceeded');
		});
		expect(() => dismiss(T0)).not.toThrow();
	});
});
