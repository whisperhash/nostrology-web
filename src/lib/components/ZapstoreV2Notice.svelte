<script lang="ts">
	import { onMount, tick } from 'svelte';
	import {
		ZAPSTORE_V2_NOTICE_KEY,
		ZAPSTORE_V2_NOTICE_TTL_MS,
		dismiss,
		isDismissed
	} from '$lib/notices/zapstore-v2';

	// TEMPORARY: once the Zapstore metrics are aligned with Zapstore v2, delete this component and
	// its test, $lib/notices/zapstore-v2 and its test, the <ZapstoreV2Notice /> in
	// src/routes/(app)/zapstore/(shell)/+layout.svelte, and the shell-notice tests beside that shell.
	//
	// Rendered by the Zapstore shell layout, so one dismissal covers /zapstore and
	// /zapstore/leaderboards (see $lib/notices/zapstore-v2 for the persistence contract). The app
	// and publisher pages sit outside that layout and do not show it.
	//
	// Client-only on purpose: `visible` starts false and is decided in onMount. The server cannot
	// know whether THIS browser dismissed the notice - localStorage is client state - so rendering it
	// there would flash it at everyone who already dismissed it, on every full page load, and would
	// also put it into the HTML that crawlers and agents read. The accepted cost is layout shift: on
	// a first, non-dismissed view the notice appears after hydration and pushes the page down. Do
	// NOT "fix" that by server-rendering it.
	let visible = false;

	// Stated in the dismiss control's label, derived so the copy cannot drift from the window the
	// module actually enforces.
	const ttlDays = Math.round(ZAPSTORE_V2_NOTICE_TTL_MS / 86_400_000);

	onMount(() => {
		visible = !isDismissed();

		// Dismissing in one tab silences the others too. Without this, a second open tab keeps
		// showing the notice AND re-dismissing there rewrites the instant, restarting the 7 days
		// from a click the reader already made. A null key is another tab's localStorage.clear().
		const onStorage = (e: StorageEvent) => {
			if (e.key === ZAPSTORE_V2_NOTICE_KEY || e.key === null) visible = !isDismissed();
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	});

	async function onDismiss() {
		dismiss();
		visible = false;
		// The activated button is now gone, which drops focus to <body> and sends the next Tab back
		// to the top of the document. Hand focus to the page's heading instead - it is where the
		// notice sat, and moving there is also the screen-reader-audible confirmation that the
		// notice was removed.
		await tick();
		const heading = document.querySelector<HTMLElement>('main h1');
		if (heading) {
			heading.tabIndex = -1; // programmatic focus only; stays out of the tab order
			heading.focus();
		}
	}
</script>

{#if visible}
	<!-- Amber, though amber and orange otherwise mark bitcoin on this site: the colour was chosen
	     for this notice, the same as the site's earlier dismissible notice. Amber, not red: it is a
	     heads-up that figures may move, not a failure. The tint is a translucent amber wash over the
	     page's gray-900, which keeps it clearly noticeable against the gray cards without reading as
	     an alarm.
	     `role="note"` rather than a live region: the whole element is inserted at once (see the
	     client-only note above), and live regions only announce reliably when an EXISTING region's
	     contents change - so `status`/`alert` would have promised an announcement several screen
	     readers never make. Static semantics plus DOM order (it precedes the page heading) is what
	     actually gets it read. -->
	<div
		role="note"
		aria-label="Zapstore v2 notice"
		class="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-400/10 px-4 py-3 sm:gap-4 sm:px-5 sm:py-4"
	>
		<svg
			class="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
			stroke-width="2"
			aria-hidden="true"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				d="M11.25 11.25h.75v4.5h.75M12 8.25h.008v.008H12V8.25zM21 12a9 9 0 11-18 0 9 9 0 0118 0z"
			/>
		</svg>

		<!-- min-w-0 so the paragraph can wrap instead of forcing the row wider than a phone
		     viewport; the icon and the button are shrink-0 beside it. -->
		<p class="min-w-0 flex-1 text-sm leading-relaxed text-amber-100 sm:text-base">
			<span class="font-semibold text-amber-200">Heads-up:</span> these metrics don't fully reflect
			Zapstore v2 yet. App, publisher and zap figures are being aligned with its changes.
		</p>

		<!-- 40px hit target (thumbs, not cursors), pulled into the padding so it optically aligns
		     with the first line of text rather than adding height on a wrapped mobile layout. -->
		<button
			type="button"
			aria-label="Dismiss this notice for {ttlDays} days"
			title="Dismiss for {ttlDays} days"
			class="-my-1.5 -mr-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-amber-300/80 transition-colors hover:bg-amber-400/15 hover:text-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
			on:click={onDismiss}
		>
			<svg
				class="h-5 w-5"
				fill="none"
				viewBox="0 0 24 24"
				stroke="currentColor"
				stroke-width="2"
				aria-hidden="true"
			>
				<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
			</svg>
		</button>
	</div>
{/if}
