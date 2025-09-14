<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { StreamingState } from '$lib/api';
	import type { SkeletonPreview } from '$lib/types';
	import { 
		normalizeSkeleton, 
		getAdventureHook, 
		getExperienceTeases, 
		getDestinationEmoji, 
		getJourneyTransition, 
		getDayRange,
		getExcitementMessage 
	} from '$lib/utils/normalize';

	// Props
	export let streamingState: StreamingState | null = null;
	export let visible = false;
	export let destination: string | undefined = undefined;
	export let days: number | null = null;

	const dispatch = createEventDispatcher<{
		retry: void;
		useSkeleton: any;
		cancel: void;
	}>();

	// Derived state - cleaner than props drilling
	$: stage = streamingState?.stage || 'analyzing';
	$: progress = streamingState?.progress || 0;
	$: skeleton = streamingState?.skeleton;
	$: message = streamingState?.message || 'Preparing your trip...';
	$: generationPath = streamingState?.generationPath;
	
	// UI guards
	$: isPathB = generationPath === 'ai_strategic';
	$: isPathC = generationPath === 'deterministic';
	// SIMPLIFIED: Show skeleton if we have skeleton data and stage allows it
	// Remove strict path requirements that might be causing issues
	$: showSkeleton = !!skeleton && stage !== 'anticipation' && stage !== 'error' && stage !== 'complete';
	$: isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

	// Extract and normalize skeleton data using bulletproof utility
	$: normalizedSkeleton = normalizeSkeleton(streamingState?.skeleton);
	$: timeline = sortTimelineByDay(normalizedSkeleton.timeline);
	$: uniqueBases = normalizedSkeleton.unique_bases.length > 0 
		? normalizedSkeleton.unique_bases 
		: extractBasesFromTimeline(timeline);
	$: architecture = normalizedSkeleton.architecture;
	
	// Extract destination and days with fallbacks
	$: displayDestination = destination || streamingState?.destination || 'Your destination';
	$: displayDays = days || streamingState?.duration_days || streamingState?.days;
	

	// Adventure-focused progress messaging
	function getStepCopy(progress: number): string {
		return getExcitementMessage(progress);
	}

	function getHeaderMessage(): string {
		if (stage === 'anticipation') return '✨ Crafting your perfect Morocco adventure…';
		if (showSkeleton) return '🗺️ Your journey unfolds…';
		return `✨ ${getExcitementMessage(progress)}`;
	}

	function handleRetry() {
		dispatch('retry');
	}

	function handleUseSkeleton() {
		if (skeleton) {
			dispatch('useSkeleton', skeleton);
		}
	}

	function handleCancel() {
		dispatch('cancel');
	}

	// Sort timeline by day number to ensure correct sequencing
	function sortTimelineByDay(timeline: any[]): any[] {
		if (!timeline || !Array.isArray(timeline)) return [];
		return [...timeline].sort((a, b) => {
			const dayA = a.day_number || a.day || 0;
			const dayB = b.day_number || b.day || 0;
			return dayA - dayB;
		});
	}

	// Extract unique bases from timeline if unique_bases is not available
	function extractBasesFromTimeline(timeline: any[]): string[] {
		if (!timeline || !Array.isArray(timeline)) return [];
		const bases = new Set<string>();
		timeline.forEach(day => {
			if (day.base_location) {
				bases.add(day.base_location);
			}
		});
		return Array.from(bases);
	}

	// Count nights for a base location (safe version)
	function countNightsInBase(timeline: any[], baseName: string): number {
		if (!timeline || !Array.isArray(timeline)) return 0;
		return timeline.filter((day: any) => 
			day.base_location === baseName && !day.is_travel_day
		).length;
	}

	// Safe nights calculation for template use
	const nightsFor = (baseName: string): number => 
		countNightsInBase(timeline, baseName);
</script>

{#if visible}
	<div class="overlay" aria-live="polite" class:mobile={isMobile}>
		<div class="card" role="status" aria-label="Generating your itinerary">
			<!-- Header -->
			<div class="head">
				<h2>{getHeaderMessage()}</h2>
				{#if displayDestination !== 'Your destination'}
					<p class="sub">
						{displayDestination}{#if displayDays} • {displayDays} {displayDays === 1 ? 'day' : 'days'}{/if}
						{#if generationPath === 'deterministic'} • Single-base focus{/if}
						{#if generationPath === 'ai_strategic'} • Multi-hub planner{/if}
					</p>
				{/if}
			</div>

			<!-- Body -->
			<div class="body">
				{#if showSkeleton && normalizedSkeleton.base_allocation.length > 0}
					<!-- Journey Story Flow -->
					<div class="journey-unfolds">
						<h3 class="journey-title">YOUR JOURNEY UNFOLDS</h3>
						
						<div class="journey-flow">
							{#each normalizedSkeleton.base_allocation as base, i (`${base.city}-${base.sequence || i}`)}
								<div class="destination" class:building={false}>
									<div class="destination-header">
										<div class="destination-icon">{getDestinationEmoji(base.city)}</div>
										<div class="destination-info">
											<h4 class="destination-title">
												{getDayRange(base, i, normalizedSkeleton.base_allocation)}: {base.city.toUpperCase()}
											</h4>
											<p class="adventure-hook">{getAdventureHook(base.city, base.rationale)}</p>
										</div>
									</div>
									
									<div class="experiences">
										{#each getExperienceTeases(base.city) as experience}
											<div class="experience-tease">→ {experience}</div>
										{/each}
									</div>
								</div>
								
								<!-- Travel Transition -->
								{#if i < normalizedSkeleton.base_allocation.length - 1}
									{@const travelDay = normalizedSkeleton.travel_days.find(td => td.from_city === base.city)}
									{#if travelDay}
										<div class="journey-transition">
											{getJourneyTransition(travelDay)}
										</div>
									{/if}
								{/if}
							{/each}
						</div>
					</div>
				{/if}

				<!-- Progress -->
				{#if stage !== 'complete' && stage !== 'error'}
					<div class="progress" class:with-skeleton={showSkeleton}>
						<div class="bar">
							<div class="fill" style={`--progress: ${Math.round(progress)}%`}></div>
						</div>
						<div class="meta">
							<span class="pct">{Math.round(progress)}%</span>
							<span class="copy">{getStepCopy(progress)}</span>
						</div>
					</div>
				{/if}

				<!-- Success state -->
				{#if stage === 'complete'}
					<div class="success">
						<div class="success-icon">🎉</div>
						<h3>Perfect! Your adventure is ready.</h3>
						<p>Complete with detailed activities, local secrets, and perfect timing.</p>
					</div>
				{/if}

				<!-- Error state (graceful with skeleton) -->
				{#if stage === 'error'}
					<div class="error">
						<div class="error-icon">😅</div>
						<h3>We hit a creative snag!</h3>
						{#if skeleton}
							<p>Good news: your trip structure is saved. You can continue from this outline while we refetch details.</p>
							<div class="error-actions">
								<button class="btn btn-primary" on:click={handleRetry}>
									🔄 Try Again
								</button>
								<button class="btn btn-secondary" on:click={handleUseSkeleton}>
									📖 Use Draft Version
								</button>
							</div>
						{:else}
							<p>Please try again — the connection dropped.</p>
							<div class="error-actions">
								<button class="btn btn-primary" on:click={handleRetry}>
									🔄 Try Again
								</button>
								<button class="btn btn-ghost" on:click={handleCancel}>
									← Back to Form
								</button>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<svelte:window on:keydown={(e) => {
	if (e.key === 'Escape' && visible) {
		dispatch('cancel');
	}
}} />

<style>
	/* Overlay positioning */
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		background: rgba(0, 0, 0, 0.02);
		backdrop-filter: blur(2px);
		pointer-events: none; /* card handles interactions */
	}

	.card {
		pointer-events: auto;
		width: min(720px, 92vw);
		max-height: 85vh;
		background: rgba(255, 255, 255, 0.95);
		border: 1px solid rgba(28, 25, 23, 0.08);
		backdrop-filter: blur(20px);
		border-radius: var(--r-2xl);
		box-shadow: 
			0 10px 40px rgba(28, 25, 23, 0.12),
			0 4px 12px rgba(28, 25, 23, 0.08);
		padding: var(--space-6);
		overflow-y: auto;
	}

	/* Header */
	.head h2 {
		margin: 0 0 var(--space-2) 0;
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--accent);
		transform: rotate(-0.3deg);
	}

	.sub {
		margin: 0;
		color: var(--muted);
		font-size: var(--text-sm);
		opacity: 0.9;
	}

	.body {
		margin-top: var(--space-4);
	}

	/* Journey Story Flow */
	.journey-unfolds {
		padding: var(--space-5);
		background: linear-gradient(135deg, 
			rgba(194, 65, 12, 0.03), 
			rgba(194, 65, 12, 0.01),
			rgba(245, 158, 11, 0.02)
		);
		border: 1px solid rgba(194, 65, 12, 0.1);
		border-radius: var(--r-xl);
		margin-bottom: var(--space-4);
	}

	.journey-title {
		text-align: center;
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		color: var(--accent);
		margin: 0 0 var(--space-5) 0;
		letter-spacing: 0.5px;
		transform: rotate(-0.5deg);
	}

	.journey-flow {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	/* Destination Cards */
	.destination {
		background: rgba(255, 255, 255, 0.7);
		border: 1px solid rgba(194, 65, 12, 0.1);
		border-radius: var(--r-lg);
		padding: var(--space-4);
		transition: all 0.3s ease;
	}

	.destination.building {
		background: rgba(245, 158, 11, 0.1);
		border-color: rgba(245, 158, 11, 0.2);
		box-shadow: 0 4px 12px rgba(245, 158, 11, 0.1);
	}

	.destination-header {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		margin-bottom: var(--space-3);
	}

	.destination-icon {
		font-size: 2rem;
		flex-shrink: 0;
		line-height: 1;
	}

	.destination-info {
		flex: 1;
	}

	.destination-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.2deg);
		font-weight: 600;
	}

	.adventure-hook {
		color: var(--muted);
		font-style: italic;
		font-size: var(--text-sm);
		margin: 0;
		line-height: 1.4;
	}

	.experiences {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.experience-tease {
		color: var(--ink);
		font-size: var(--text-sm);
		line-height: 1.3;
		opacity: 0.8;
	}

	/* Journey Transitions */
	.journey-transition {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-3) 0;
		font-size: var(--text-sm);
		color: var(--muted);
		font-style: italic;
		text-align: center;
		position: relative;
		background: var(--surface);
		padding: var(--space-2) var(--space-4);
		border-radius: 999px;
		border: 1px solid rgba(194, 65, 12, 0.08);
		z-index: 2;
	}

	.journey-transition::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 1px;
		background: linear-gradient(90deg, transparent, rgba(194, 65, 12, 0.2), transparent);
		z-index: 1;
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
	}

	.badge {
		background: var(--accent);
		color: white;
		font-size: var(--text-xs);
		font-weight: 600;
		padding: var(--space-1) var(--space-3);
		border-radius: 999px;
		white-space: nowrap;
	}

	.why {
		font-size: var(--text-sm);
	}

	.why summary {
		cursor: pointer;
		color: var(--accent);
		font-weight: 500;
		list-style: none;
	}

	.why summary::-webkit-details-marker {
		display: none;
	}

	.why summary::before {
		content: '→';
		margin-right: var(--space-1);
		transition: transform 0.2s ease;
	}

	.why[open] summary::before {
		transform: rotate(90deg);
	}

	.why p {
		margin: var(--space-2) 0 0 var(--space-4);
		color: var(--muted);
		font-style: italic;
	}

	/* Bases */
	.bases {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.chip {
		background: rgba(255, 255, 255, 0.8);
		border: 1px solid rgba(194, 65, 12, 0.12);
		padding: var(--space-2) var(--space-3);
		border-radius: 999px;
		font-size: var(--text-sm);
		font-weight: 500;
	}

	.chip em {
		margin-left: var(--space-2);
		font-style: normal;
		color: var(--muted);
		font-size: var(--text-xs);
	}

	/* Timeline */
	.timeline {
		display: flex;
		gap: var(--space-2);
		overflow-x: auto;
		padding-bottom: var(--space-1);
		scrollbar-width: thin;
		scrollbar-color: rgba(194, 65, 12, 0.3) transparent;
	}

	.timeline::-webkit-scrollbar {
		height: 4px;
	}

	.timeline::-webkit-scrollbar-thumb {
		background: rgba(194, 65, 12, 0.3);
		border-radius: 999px;
	}

	.timeline.stacked {
		flex-direction: column;
		align-items: flex-start;
	}

	.pill {
		white-space: nowrap;
		background: rgba(255, 255, 255, 0.9);
		border: 1px solid rgba(28, 25, 23, 0.08);
		padding: var(--space-2) var(--space-3);
		border-radius: 999px;
		font-size: var(--text-sm);
		flex-shrink: 0;
	}

	.pill strong {
		color: var(--accent);
	}

	.pill .move {
		margin-left: var(--space-2);
		color: #ef4444;
		font-weight: 600;
	}

	/* Progress */
	.progress {
		margin-top: var(--space-4);
	}

	.progress.with-skeleton {
		margin-top: 0;
	}

	.bar {
		height: 8px;
		background: rgba(28, 25, 23, 0.08);
		border-radius: 999px;
		overflow: hidden;
	}

	.fill {
		height: 100%;
		width: var(--progress);
		background: linear-gradient(90deg, var(--accent), rgba(194, 65, 12, 0.75));
		border-radius: 999px;
		position: relative;
		transition: width 0.3s ease;
	}

	.fill::after {
		content: '';
		position: absolute;
		right: 0;
		top: 0;
		height: 100%;
		width: 18px;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4));
		border-radius: 999px;
	}

	.meta {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: var(--space-2);
		font-size: var(--text-sm);
		color: var(--muted);
		gap: var(--space-3);
	}

	.pct {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
		color: var(--accent);
		flex-shrink: 0;
	}

	.copy {
		text-align: right;
		font-style: italic;
	}

	/* Success state */
	.success {
		text-align: center;
		padding: var(--space-4) 0;
	}

	.success-icon {
		font-size: 3rem;
		margin-bottom: var(--space-3);
		animation: celebration 2s ease-in-out infinite;
	}

	@keyframes celebration {
		0%, 100% { transform: scale(1) rotate(0deg); }
		25% { transform: scale(1.1) rotate(-3deg); }
		75% { transform: scale(1.1) rotate(3deg); }
	}

	.success h3 {
		margin: 0 0 var(--space-2) 0;
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		color: var(--accent);
		transform: rotate(-0.2deg);
	}

	.success p {
		margin: 0;
		color: var(--muted);
		font-style: italic;
	}

	/* Error state */
	.error {
		text-align: center;
		padding: var(--space-4);
		background: linear-gradient(135deg, rgba(239, 68, 68, 0.05), rgba(239, 68, 68, 0.02));
		border: 1px solid rgba(239, 68, 68, 0.1);
		border-radius: var(--r-lg);
	}

	.error-icon {
		font-size: 2.5rem;
		margin-bottom: var(--space-3);
	}

	.error h3 {
		margin: 0 0 var(--space-2) 0;
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		color: #dc2626;
		transform: rotate(-0.2deg);
	}

	.error p {
		margin: 0 0 var(--space-4) 0;
		color: var(--muted);
	}

	.error-actions {
		display: flex;
		gap: var(--space-3);
		justify-content: center;
		flex-wrap: wrap;
	}

	/* Buttons */
	.btn {
		padding: var(--space-2) var(--space-4);
		border-radius: var(--r-lg);
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s ease;
		border: 1px solid transparent;
		font-size: var(--text-sm);
	}

	.btn-primary {
		background: var(--accent);
		color: white;
	}

	.btn-primary:hover {
		background: #a0370a;
		transform: translateY(-1px);
	}

	.btn-secondary {
		background: rgba(28, 25, 23, 0.08);
		color: var(--ink);
		border-color: rgba(28, 25, 23, 0.12);
	}

	.btn-secondary:hover {
		background: rgba(28, 25, 23, 0.12);
		transform: translateY(-1px);
	}

	.btn-ghost {
		background: transparent;
		color: var(--muted);
		border-color: rgba(28, 25, 23, 0.12);
	}

	.btn-ghost:hover {
		color: var(--ink);
		border-color: rgba(28, 25, 23, 0.2);
	}

	/* Mobile responsive */
	.overlay.mobile .card {
		width: 95vw;
		padding: var(--space-4);
	}

	.overlay.mobile .head h2 {
		font-size: var(--text-lg);
	}

	.overlay.mobile .meta {
		flex-direction: column;
		gap: var(--space-2);
		text-align: center;
	}

	.overlay.mobile .copy {
		text-align: center;
	}

	.overlay.mobile .error-actions {
		flex-direction: column;
	}

	/* Mobile journey flow */
	.overlay.mobile .journey-unfolds {
		padding: var(--space-4);
	}

	.overlay.mobile .destination-header {
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
	}

	.overlay.mobile .destination-icon {
		font-size: 1.5rem;
	}

	.overlay.mobile .destination-title {
		font-size: var(--text-base);
	}

	/* Accessibility */
	@media (prefers-reduced-motion: reduce) {
		.success-icon {
			animation: none;
		}

		.fill,
		.btn {
			transition: none;
		}
	}

	@media (prefers-contrast: high) {
		.card {
			background: white;
			border-color: var(--ink);
		}

		.skeleton {
			background: #f9f9f9;
			border-color: var(--ink);
		}

		.badge {
			background: var(--ink);
		}
	}
</style>