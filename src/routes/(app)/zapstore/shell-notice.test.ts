import { fireEvent, render } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ZAPSTORE_V2_NOTICE_KEY } from '$lib/notices/zapstore-v2';
import { installStorage } from '$lib/testing/mem-storage';
import ZapstoreShell from './(shell)/+layout.svelte';

// Where the Zapstore v2 notice sits: first in the shell layout both pills' pages share
// (/zapstore and /zapstore/leaderboards), above the Zapstore heading, so it is the first thing
// read; one stored dismissal covers both pages. Its own behaviour is
// $lib/components/ZapstoreV2Notice.test.ts; that the server sends none of it,
// shell-notice.ssr.test.ts.

const url = vi.hoisted(() => ({ current: new URL('https://site.test/zapstore') }));
vi.mock('$app/stores', async () => {
	const { readable } = await import('svelte/store');
	return { page: { subscribe: (fn: (v: unknown) => void) => readable({ url: url.current }).subscribe(fn) } };
});

const shellOf = (container: HTMLElement) => container.querySelector<HTMLElement>('div.space-y-6')!;

describe.each(['/zapstore', '/zapstore/leaderboards'])('the Zapstore shell at %s', (path) => {
	beforeEach(() => {
		installStorage();
		url.current = new URL('https://site.test' + path);
	});

	it('opens with the notice, above the Zapstore heading', () => {
		const { container, getByRole } = render(ZapstoreShell);
		const notice = getByRole('note', { name: 'Zapstore v2 notice' });
		const heading = getByRole('heading', { level: 1, name: 'Zapstore' });
		expect(shellOf(container).firstElementChild).toBe(notice);
		// DOCUMENT_POSITION_FOLLOWING: the heading comes after the notice, in reading order too.
		expect(notice.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('leaves no element behind once dismissed, so the heading row opens the shell again', () => {
		window.localStorage.setItem(ZAPSTORE_V2_NOTICE_KEY, String(Date.now()));
		const { container, queryByRole, getByRole } = render(ZapstoreShell);
		expect(queryByRole('note')).toBeNull();
		// The space-y-* wrapper spaces ELEMENT siblings, so a dismissed notice must leave none behind.
		// (jsdom applies no CSS - this asserts the precondition: the false branch emits no element.)
		expect(shellOf(container).firstElementChild!.contains(getByRole('heading', { level: 1 }))).toBe(true);
	});

	it('hands focus to the Zapstore heading when dismissed, as the page is laid out', async () => {
		// The shell inside a <main>, as the app layout places it: the heading is not main's child.
		const main = document.createElement('main');
		document.body.appendChild(main);
		try {
			const { getByRole } = render(ZapstoreShell, { target: main });
			await fireEvent.click(getByRole('button', { name: /^Dismiss this notice/ }));
			const heading = getByRole('heading', { level: 1, name: 'Zapstore' });
			expect(document.activeElement).toBe(heading);
			expect(heading.tabIndex).toBe(-1);
		} finally {
			main.remove();
		}
	});
});

describe('which pages carry the notice', () => {
	it('only the Zapstore shell renders it, so no page outside /zapstore and /zapstore/leaderboards does', () => {
		const sources = import.meta.glob('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true });
		const naming = Object.entries(sources)
			.filter(([, text]) => String(text).includes('ZapstoreV2Notice'))
			.map(([file]) => file)
			.sort();
		expect(naming).toEqual(['/src/lib/components/ZapstoreV2Notice.svelte', '/src/routes/(app)/zapstore/(shell)/+layout.svelte']);
	});
});
