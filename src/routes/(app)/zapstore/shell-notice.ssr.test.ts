// @vitest-environment node
//
// The Zapstore v2 notice is client-only: the server cannot know whether this browser dismissed it,
// so the HTML it serves for /zapstore and /zapstore/leaderboards holds none of it - not for a
// reader who dismissed it, and not for the crawlers and agents that read those pages either. What
// it shows once mounted is $lib/components/ZapstoreV2Notice.test.ts, and where it sits in the
// shell, shell-notice.test.ts.
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

import ZapstoreV2Notice from '$lib/components/ZapstoreV2Notice.svelte';
import ZapstoreShell from './(shell)/+layout.svelte';

// The shell's pill bar reads $page; a layout rendered on its own has no router, so the store is
// supplied here, as in the other page tests.
const url = vi.hoisted(() => ({ current: new URL('https://site.test/zapstore') }));
vi.mock('$app/stores', async () => {
	const { readable } = await import('svelte/store');
	return { page: { subscribe: (fn: (v: unknown) => void) => readable({ url: url.current }).subscribe(fn) } };
});

// The notice's own markers, not words the shell's other text might come to use.
const NOTICE = /role="note"|Zapstore v2 notice|Dismiss this notice|fully reflect Zapstore v2/;

describe('the Zapstore v2 notice on the server', () => {
	it('renders nothing by itself', () => {
		const { body } = render(ZapstoreV2Notice as Component<any>);
		expect(body.replace(/<!--[\s\S]*?-->/g, '').trim()).toBe('');
	});

	it.each(['/zapstore', '/zapstore/leaderboards'])('is not in the shell the server sends for %s', (path) => {
		url.current = new URL('https://site.test' + path);
		const { body } = render(ZapstoreShell as Component<any>);
		// The shell itself did render: without this, an empty body would pass the check below.
		expect(body).toMatch(/<h1[^>]*>Zapstore<\/h1>/);
		expect(body).toContain('aria-label="Zapstore"');
		expect(body).not.toMatch(NOTICE);
	});
});
