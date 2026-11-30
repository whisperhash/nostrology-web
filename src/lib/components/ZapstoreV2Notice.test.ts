import { render, fireEvent } from '@testing-library/svelte';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import ZapstoreV2Notice from './ZapstoreV2Notice.svelte';
import { installStorage } from '$lib/testing/mem-storage';
import { ZAPSTORE_V2_NOTICE_KEY, ZAPSTORE_V2_NOTICE_TTL_MS } from '$lib/notices/zapstore-v2';

const TTL_DAYS = Math.round(ZAPSTORE_V2_NOTICE_TTL_MS / 86_400_000);
const DISMISS_LABEL = `Dismiss this notice for ${TTL_DAYS} days`;
const settle = () => new Promise((r) => setTimeout(r, 0));

/**
 * The notice is client-only by design (see the component header), so every assertion here is
 * post-mount - which is what render() gives us. That the server renders none of it is
 * src/routes/(app)/zapstore/shell-notice.ssr.test.ts, and where it sits, shell-notice.test.ts there.
 */
describe('ZapstoreV2Notice', () => {
	beforeEach(() => {
		installStorage();
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('shows the notice when nothing was dismissed', () => {
		const { getByRole } = render(ZapstoreV2Notice);
		const notice = getByRole('note', { name: 'Zapstore v2 notice' });
		// Normalize the whitespace the template's line wrapping introduces.
		expect(notice.textContent!.replace(/\s+/g, ' ').trim()).toBe(
			"Heads-up: these metrics don't fully reflect Zapstore v2 yet. App, publisher and zap " +
				'figures are being aligned with its changes.'
		);
	});

	it('states the real window in the dismiss control, derived from the module', () => {
		const { getByLabelText } = render(ZapstoreV2Notice);
		// Derived, not hardcoded: change ZAPSTORE_V2_NOTICE_TTL_MS and the label must follow rather
		// than silently promise a window that is no longer enforced.
		expect(TTL_DAYS).toBe(7);
		expect(getByLabelText(DISMISS_LABEL).getAttribute('title')).toBe(`Dismiss for ${TTL_DAYS} days`);
	});

	it('renders nothing when a dismissal is still within the 7-day window', () => {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now() - 60_000));
		const { queryByRole } = render(ZapstoreV2Notice);
		expect(queryByRole('note')).toBeNull();
	});

	it('renders again once the dismissal has expired', () => {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now() - ZAPSTORE_V2_NOTICE_TTL_MS - 1));
		const { queryByRole } = render(ZapstoreV2Notice);
		expect(queryByRole('note')).not.toBeNull();
	});

	it('hides itself and persists the dismissal instant when dismissed', async () => {
		const now = 1_800_000_000_000;
		vi.spyOn(Date, 'now').mockReturnValue(now);

		const { getByLabelText, queryByRole } = render(ZapstoreV2Notice);
		await fireEvent.click(getByLabelText(DISMISS_LABEL));

		expect(queryByRole('note')).toBeNull();
		expect(window.localStorage.getItem(ZAPSTORE_V2_NOTICE_KEY)).toBe(String(now));
	});

	it('moves focus to the page heading instead of dropping it on <body>', async () => {
		// The activated button is removed by the dismissal; without this, the next Tab would restart
		// from the top of the document.
		const heading = document.createElement('h1');
		const main = document.createElement('main');
		main.appendChild(heading);
		document.body.appendChild(main);
		try {
			const { getByLabelText } = render(ZapstoreV2Notice);
			await fireEvent.click(getByLabelText(DISMISS_LABEL));
			expect(document.activeElement).toBe(heading);
			expect(heading.tabIndex).toBe(-1); // focusable programmatically, not by Tab
		} finally {
			main.remove();
		}
	});

	it('hides itself for this page view even when storage refuses the write', async () => {
		const storage = installStorage();
		vi.spyOn(storage, 'setItem').mockImplementation(() => {
			throw new Error('storage disabled');
		});
		const { getByLabelText, queryByRole } = render(ZapstoreV2Notice);
		await fireEvent.click(getByLabelText(DISMISS_LABEL));
		expect(queryByRole('note')).toBeNull();
	});

	it('survives dismissal on a page that has no heading to focus', async () => {
		const { getByLabelText, queryByRole } = render(ZapstoreV2Notice);
		await fireEvent.click(getByLabelText(DISMISS_LABEL));
		expect(queryByRole('note')).toBeNull();
	});

	it('stays hidden on the next page after dismissal', async () => {
		const first = render(ZapstoreV2Notice);
		await fireEvent.click(first.getByLabelText(DISMISS_LABEL));
		first.unmount();

		// A later full page load (or a return from an app's page), mounting a fresh instance. A pill
		// click keeps the shell, and this instance, mounted.
		const second = render(ZapstoreV2Notice);
		expect(second.queryByRole('note')).toBeNull();
	});

	it('hides itself when another tab dismisses the notice', async () => {
		const { queryByRole } = render(ZapstoreV2Notice);
		expect(queryByRole('note')).not.toBeNull();

		// The other tab wrote the instant; this tab only sees the storage event.
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now()));
		window.dispatchEvent(new StorageEvent('storage', { key: ZAPSTORE_V2_NOTICE_KEY }));
		await settle();

		expect(queryByRole('note')).toBeNull();
	});

	it('shows itself again when another tab clears the storage (a null key)', async () => {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now()));
		const { queryByRole } = render(ZapstoreV2Notice);
		expect(queryByRole('note')).toBeNull();

		window.localStorage.clear();
		window.dispatchEvent(new StorageEvent('storage', { key: null }));
		await settle();

		expect(queryByRole('note')).not.toBeNull();
	});

	it('keeps following other tabs, event after event', async () => {
		const { queryByRole } = render(ZapstoreV2Notice);

		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now()));
		window.dispatchEvent(new StorageEvent('storage', { key: ZAPSTORE_V2_NOTICE_KEY }));
		await settle();
		expect(queryByRole('note')).toBeNull();

		window.localStorage.removeItem(ZAPSTORE_V2_NOTICE_KEY);
		window.dispatchEvent(new StorageEvent('storage', { key: ZAPSTORE_V2_NOTICE_KEY }));
		await settle();
		expect(queryByRole('note')).not.toBeNull();
	});

	it('stops listening for storage events once unmounted', () => {
		const add = vi.spyOn(window, 'addEventListener');
		const remove = vi.spyOn(window, 'removeEventListener');
		const { unmount } = render(ZapstoreV2Notice);
		const added = add.mock.calls.filter(([type]) => type === 'storage').map(([, listener]) => listener);
		expect(added).toHaveLength(1);
		unmount();
		// The very listener it added, not merely some storage listener.
		expect(remove.mock.calls.filter(([type]) => type === 'storage').map(([, listener]) => listener)).toContain(added[0]);
	});
});
