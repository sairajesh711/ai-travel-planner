<script lang="ts">
	import type { TripArchitecture } from '$lib/types';
	import { FeatureFlags } from '$lib/utils/feature-flags';

	export let architecture: TripArchitecture | null | undefined;

	// Pattern icons using simple SVG paths
	const PATTERN_ICONS: Record<string, string> = {
		single_base: '<circle cx="8" cy="8" r="3" stroke-width="1.5"/><circle cx="8" cy="8" r="1" fill="currentColor"/>',
		multi_hub: '<circle cx="4" cy="4" r="1.5" stroke-width="1"/><circle cx="12" cy="4" r="1.5" stroke-width="1"/><circle cx="8" cy="12" r="1.5" stroke-width="1"/><path d="M5.5 4.5L6.5 11.5M10.5 4.5L9.5 11.5" stroke-width="1"/>',
		linear: '<path d="M2 8L14 8M10 4L14 8L10 12" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
	};

	const PATTERN_LABELS: Record<string, string> = {
		single_base: 'Single Base',
		multi_hub: 'Multi-Hub',
		linear: 'Linear Route'
	};

	$: shouldShow = FeatureFlags.patternBadges && architecture?.pattern;
</script>

{#if shouldShow}
	<div class="trip-architecture" role="complementary" aria-label="Trip structure information">
		<div class="architecture-badge">
			<div class="pattern-icon" aria-hidden="true">
				<!-- SVG paths are hardcoded and safe from XSS -->
				<!-- svelte-ignore svelte/no-at-html-tags -->
				<svg viewBox="0 0 16 16" class="icon-stroke">
					{@html PATTERN_ICONS[architecture.pattern]}
				</svg>
			</div>
			
			<div class="pattern-info">
				<span class="pattern-label">
					{PATTERN_LABELS[architecture.pattern]}
					{#if architecture.looped}
						<span class="loop-indicator" title="Round-trip">↻</span>
					{/if}
				</span>
				
				{#if architecture.rationale}
					<span class="pattern-rationale" title="Why this structure?">
						{architecture.rationale}
					</span>
				{/if}
			</div>
		</div>

		{#if architecture.hubs && architecture.hubs.length > 0}
			<div class="hub-timeline" aria-label="Hub timeline">
				{#each architecture.hubs as hub, index}
					<div class="hub-stop" title={hub.rationale}>
						<span class="hub-name">{hub.name}</span>
						<span class="hub-duration">({hub.nights}n)</span>
						<span class="hub-days">Days {hub.arrival_day}-{hub.departure_day}</span>
					</div>
					{#if index < architecture.hubs.length - 1}
						<div class="timeline-arrow" aria-hidden="true">→</div>
					{/if}
				{/each}
				{#if architecture.looped}
					<div class="loop-arrow" aria-hidden="true" title="Returns to start">↻</div>
				{/if}
			</div>
		{/if}

		{#if architecture.legs && architecture.legs.length > 0}
			<div class="leg-summary" aria-label="Route segments">
				{#each architecture.legs as leg}
					<span class="leg-pill">{leg.from} → {leg.to} ({leg.days}d)</span>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	.trip-architecture {
		margin: 12px 0;
		padding: 12px;
		background: rgba(59, 130, 246, 0.04);
		border: 1px solid rgba(59, 130, 246, 0.15);
		border-radius: 8px;
		font-size: 0.875rem;
	}

	.architecture-badge {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		margin-bottom: 8px;
	}

	.pattern-icon {
		flex-shrink: 0;
		margin-top: 1px;
		color: #3b82f6;
	}

	.pattern-icon svg {
		width: 16px;
		height: 16px;
		stroke: currentColor;
		fill: none;
	}

	.pattern-info {
		flex: 1;
		min-width: 0;
	}

	.pattern-label {
		font-weight: 600;
		color: #1e40af;
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.loop-indicator {
		font-size: 0.75rem;
		color: #059669;
		font-weight: 500;
	}

	.pattern-rationale {
		display: block;
		font-weight: 400;
		color: #64748b;
		font-size: 0.8rem;
		line-height: 1.3;
		margin-top: 2px;
	}

	.hub-timeline {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
		margin: 8px 0;
	}

	.hub-stop {
		display: flex;
		flex-direction: column;
		align-items: center;
		background: rgba(59, 130, 246, 0.1);
		border: 1px solid rgba(59, 130, 246, 0.2);
		border-radius: 8px;
		padding: 6px 8px;
		cursor: help;
		transition: background-color 0.2s ease;
	}

	.hub-stop:hover {
		background: rgba(59, 130, 246, 0.15);
	}

	.hub-name {
		font-weight: 600;
		font-size: 0.8rem;
		color: #1e40af;
	}

	.hub-duration {
		font-size: 0.7rem;
		color: #3b82f6;
		font-weight: 500;
	}

	.hub-days {
		font-size: 0.65rem;
		color: #64748b;
		margin-top: 1px;
	}

	.timeline-arrow {
		color: #3b82f6;
		font-size: 1rem;
		font-weight: bold;
		margin: 0 2px;
	}

	.loop-arrow {
		color: #059669;
		font-size: 1.1rem;
		font-weight: bold;
		margin-left: 4px;
	}

	.leg-summary {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.leg-pill {
		background: rgba(16, 185, 129, 0.1);
		color: #047857;
		border: 1px solid rgba(16, 185, 129, 0.2);
		border-radius: 12px;
		padding: 2px 6px;
		font-size: 0.75rem;
		font-weight: 500;
		white-space: nowrap;
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.trip-architecture {
			background: #f8fafc;
			border: 2px solid #3b82f6;
		}

		.pattern-rationale {
			color: #475569;
		}

		.leg-pill {
			background: white;
			border-width: 2px;
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.trip-architecture {
			transition: none;
		}
	}
</style>