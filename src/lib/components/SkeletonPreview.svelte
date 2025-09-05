<script lang="ts">
	import type { SkeletonPreview, QualityAssessment } from '../types';
	import { getPatternDisplayText } from '../hooks/useJobPolling';
	import RelocationChip from './RelocationChip.svelte';
	import HubChip from './HubChip.svelte';
	import StructureExplainer from './StructureExplainer.svelte';
	
	export let skeleton: SkeletonPreview;
	export let quality: QualityAssessment;
	
	// Determine display mode based on quality score
	$: displayMode = quality.preview_mode || 'full';
	$: showMap = displayMode === 'full';
	$: patternText = getPatternDisplayText(skeleton.architecture.pattern);
	
	// Dynamic skeleton personality
	$: skeletonPersonality = getSkeletonPersonality();
	
	function getSkeletonPersonality(): string {
		const days = skeleton.timeline.length;
		
		if (quality.preview_mode === 'none') return 'Working behind the scenes... 🎨';
		if (quality.preview_mode === 'text') return 'Here\'s your trip outline! 📑';
		
		const excitement = days >= 7 ? '🎆' : days >= 4 ? '✨' : '🌟';
		return `Your ${days}-day adventure skeleton is ready! ${excitement}`;
	}
	
	// Group timeline by base location for cleaner display
	$: groupedTimeline = skeleton.timeline.reduce((groups, day) => {
		const base = day.base_location;
		if (!groups[base]) {
			groups[base] = [];
		}
		groups[base].push(day);
		return groups;
	}, {} as Record<string, typeof skeleton.timeline>);
	
	// Calculate nights per base
	$: baseNights = Object.entries(groupedTimeline).map(([base, days]) => ({
		base,
		nights: days.filter(day => !day.is_travel_day).length,
		days: days.length,
		firstDay: Math.min(...days.map(d => d.day_index)),
		theme: days.length > 3 ? 'Extended stay' : 'Quick visit'
	}));
	
	// Extract travel segments for relocation chips
	$: travelSegments = skeleton.timeline
		.filter(day => day.is_travel_day && day.travel_from && day.travel_to)
		.map(day => ({
			from: day.travel_from,
			to: day.travel_to,
			day: day.day_index,
			mode: estimateTransportMode(day.travel_from, day.travel_to),
			time: estimateTransportTime(day.travel_from, day.travel_to)
		}));
	
	// Smart transport mode estimation
	function estimateTransportMode(from: string, to: string): { icon: string, label: string } {
		const fromLower = from?.toLowerCase() || '';
		const toLower = to?.toLowerCase() || '';
		
		// European cities - likely train
		if (isEuropeanCity(fromLower) && isEuropeanCity(toLower)) {
			return { icon: '🚄', label: 'Train' };
		}
		
		// Same country but distant - likely flight
		if (isLongDistanceRoute(fromLower, toLower)) {
			return { icon: '✈️', label: 'Flight' };
		}
		
		// Default to train for medium distance
		return { icon: '🚌', label: 'Transport' };
	}
	
	// Smart time estimation
	function estimateTransportTime(from: string, to: string): string {
		const fromLower = from?.toLowerCase() || '';
		const toLower = to?.toLowerCase() || '';
		
		if (isLongDistanceRoute(fromLower, toLower)) {
			return '2-4h';
		}
		
		return '1-3h';
	}
	
	// Helper functions for route estimation
	function isEuropeanCity(city: string): boolean {
		const europeanCities = ['paris', 'london', 'berlin', 'rome', 'madrid', 'amsterdam', 'prague', 'vienna', 'budapest', 'barcelona', 'brussels', 'zurich', 'munich', 'florence', 'venice'];
		return europeanCities.some(euro => city.includes(euro));
	}
	
	function isLongDistanceRoute(from: string, to: string): boolean {
		// This is a simple heuristic - could be enhanced with actual distance calculation
		const longDistanceWords = ['tokyo', 'new york', 'los angeles', 'sydney', 'mumbai', 'cairo', 'cape town'];
		return longDistanceWords.some(word => from.includes(word) || to.includes(word));
	}
</script>

<!-- Skeleton Preview Container -->
<div class="skeleton-preview" data-quality={quality.preview_mode}>
	<!-- Header with Pattern Badge -->
	<header class="skeleton-header">
		<div class="pattern-badge" data-pattern={skeleton.architecture.pattern}>
			<svg viewBox="0 0 24 24" class="pattern-icon" aria-hidden="true">
				{#if skeleton.architecture.pattern === 'single_base'}
					<!-- Home icon for single base -->
					<path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m0 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1h3a1 1 0 001-1V10" stroke="currentColor" fill="none" stroke-width="2"/>
				{:else if skeleton.architecture.pattern === 'multi_hub'}
					<!-- Network icon for multi-hub -->
					<path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" stroke="currentColor" fill="none" stroke-width="2"/>
				{:else}
					<!-- Route icon for linear -->
					<path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" stroke="currentColor" fill="none" stroke-width="2"/>
				{/if}
			</svg>
			<span class="pattern-text">{patternText}</span>
		</div>
		
		<p class="duration-text">{skeleton.timeline.length} days</p>
	</header>

	<!-- Architecture Rationale (Collapsible) -->
	<details class="rationale-section">
		<summary class="rationale-trigger">
			<span>Why this structure?</span>
			<svg class="expand-icon" viewBox="0 0 24 24" aria-hidden="true">
				<path d="M19 9l-7 7-7-7" stroke="currentColor" fill="none" stroke-width="2"/>
			</svg>
		</summary>
		<p class="rationale-text">{skeleton.architecture.rationale}</p>
	</details>

	<!-- Bases Overview -->
	<section class="bases-section">
		<h3 class="section-title">Your bases</h3>
		<div class="bases-grid">
			{#each baseNights as { base, nights, theme }}
				<div class="base-chip">
					<span class="base-name">{base}</span>
					<span class="base-nights">{nights}n</span>
					<span class="base-theme">{theme}</span>
				</div>
			{/each}
		</div>
	</section>

	<!-- Relocation Segments - Enhanced Travel Chips -->
	{#if travelSegments.length > 0}
		<section class="relocations-section">
			<h3 class="section-title">Travel between bases</h3>
			<div class="relocation-chips">
				{#each travelSegments as segment}
					<div class="relocation-chip">
						<div class="relocation-route">
							<span class="relocation-from">{segment.from}</span>
							<svg viewBox="0 0 24 24" class="relocation-arrow" aria-hidden="true">
								<path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" fill="none" stroke-width="2"/>
							</svg>
							<span class="relocation-to">{segment.to}</span>
						</div>
						<div class="relocation-details">
							<span class="relocation-mode">{segment.mode.icon} {segment.mode.label}</span>
							<span class="relocation-time">{segment.time}</span>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Timeline Preview -->
	<section class="timeline-section">
		<h3 class="section-title">Timeline overview</h3>
		<div class="timeline-container">
			{#each skeleton.timeline as day, index}
				<div class="timeline-day" class:travel-day={day.is_travel_day}>
					<div class="day-marker">
						<span class="day-number">Day {day.day_index}</span>
						<span class="day-date">{new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
					</div>
					
					<div class="day-content">
						{#if day.is_travel_day}
							<div class="travel-indicator">
								<svg viewBox="0 0 24 24" class="travel-icon" aria-hidden="true">
									<path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7" stroke="currentColor" fill="none" stroke-width="2"/>
								</svg>
								<span class="travel-text">Travel to {day.base_location}</span>
								{#if day.travel_from && day.travel_to}
									<span class="travel-route">{day.travel_from} → {day.travel_to}</span>
								{/if}
							</div>
						{:else}
							<div class="base-indicator">
								<span class="base-location">{day.base_location}</span>
							</div>
						{/if}
					</div>
					
					<!-- Connector line to next day -->
					{#if index < skeleton.timeline.length - 1}
						<div class="day-connector" aria-hidden="true"></div>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- Quality Indicator (Development/Debug) -->
	{#if quality.score}
		<div class="quality-indicator" data-mode={quality.preview_mode}>
			<span class="quality-score">Quality: {quality.score}/100</span>
			<span class="preview-mode">({quality.preview_mode} mode)</span>
			{#if quality.strengths.length > 0}
				<div class="quality-strengths">
					<span>✓ {quality.strengths.join(', ')}</span>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* Skeleton Preview - Paper Journal Aesthetic */
	.skeleton-preview {
		background: var(--paper);
		border-radius: var(--r-xl);
		padding: var(--space-6);
		margin-bottom: var(--space-6);
		box-shadow: var(--shadow-sm);
		border: 1px solid rgba(28, 25, 23, 0.08);
	}

	.skeleton-preview[data-quality="text"] {
		/* Simplified styling for text-only mode */
		padding: var(--space-4);
	}

	/* Header */
	.skeleton-header {
		margin-bottom: var(--space-6);
		padding-bottom: var(--space-4);
		border-bottom: 1px dashed rgba(28, 25, 23, 0.15);
		text-align: center;
	}

	.skeleton-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.3deg);
	}

	.pattern-badge {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--accent-wash);
		border: 1px solid var(--accent-wash);
		border-radius: var(--r-full);
		color: var(--accent);
	}

	.pattern-icon {
		width: 18px;
		height: 18px;
	}

	.pattern-text {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.duration-text {
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		color: var(--muted);
		margin: 0;
		transform: rotate(-1deg);
	}

	/* Rationale Section */
	.rationale-section {
		margin-bottom: var(--space-5);
	}

	.rationale-trigger {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent);
		cursor: pointer;
		list-style: none;
		padding: var(--space-2) 0;
	}

	.rationale-trigger::-webkit-details-marker {
		display: none;
	}

	.expand-icon {
		width: 16px;
		height: 16px;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.rationale-section[open] .expand-icon {
		transform: rotate(180deg);
	}

	.rationale-text {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		margin: var(--space-2) 0 0 0;
		padding-left: var(--space-4);
		border-left: 2px solid var(--accent-wash);
	}

	/* Bases Section */
	.section-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.2deg);
	}

	.section-subtitle {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		margin: 0 0 var(--space-3) 0;
		font-style: italic;
	}

	.bases-grid {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin-bottom: var(--space-5);
	}

	.base-chip {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--surface);
		border: 1px solid rgba(28, 25, 23, 0.1);
		border-radius: var(--r-lg);
		font-size: var(--text-sm);
	}

	.base-name {
		font-family: var(--font-body);
		font-weight: 600;
		color: var(--ink);
	}

	.base-nights {
		font-family: var(--font-mono);
		color: var(--accent);
		font-size: var(--text-xs);
	}

	.base-theme {
		font-family: var(--font-body);
		color: var(--muted);
		font-size: var(--text-xs);
	}

	/* Relocation Chips */
	.relocations-section {
		margin-bottom: var(--space-5);
	}

	.relocation-chips {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.relocation-chip {
		background: var(--accent-wash);
		border: 1px solid var(--accent-border);
		border-radius: var(--r-lg);
		padding: var(--space-3);
		display: flex;
		align-items: center;
		justify-content: space-between;
		transition: all var(--duration-fast) var(--ease-out);
	}

	.relocation-chip:hover {
		background: rgba(194, 65, 12, 0.08);
		transform: translateY(-1px);
		box-shadow: var(--shadow-sm);
	}

	.relocation-route {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex: 1;
	}

	.relocation-from,
	.relocation-to {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent);
	}

	.relocation-arrow {
		width: 16px;
		height: 16px;
		color: var(--muted);
		flex-shrink: 0;
	}

	.relocation-details {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-shrink: 0;
	}

	.relocation-mode {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--ink);
		background: var(--paper);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-sm);
		border: 1px solid rgba(28, 25, 23, 0.1);
		white-space: nowrap;
	}

	.relocation-time {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--muted);
		font-weight: 600;
	}

	/* Timeline */
	.timeline-container {
		position: relative;
	}

	.timeline-day {
		display: flex;
		align-items: flex-start;
		gap: var(--space-4);
		padding: var(--space-3) 0;
		position: relative;
	}

	.timeline-day.travel-day {
		background: rgba(194, 65, 12, 0.03);
		border-radius: var(--r-md);
		padding: var(--space-3);
		margin: var(--space-1) 0;
	}

	.day-marker {
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 60px;
		text-align: center;
	}

	.day-number {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent);
	}

	.day-date {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.day-content {
		flex: 1;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.travel-indicator {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.travel-icon {
		width: 16px;
		height: 16px;
		color: var(--accent);
	}

	.travel-text {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--accent);
		font-weight: 500;
	}

	.travel-route {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.base-location {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--ink);
		font-weight: 500;
	}

	.day-connector {
		position: absolute;
		left: 30px;
		top: calc(100% - var(--space-1));
		width: 2px;
		height: var(--space-4);
		background: linear-gradient(to bottom, var(--accent-wash), transparent);
	}

	/* Quality Indicator (Debug) */
	.quality-indicator {
		margin-top: var(--space-4);
		padding: var(--space-2) var(--space-3);
		background: var(--surface);
		border-radius: var(--r-md);
		font-size: var(--text-xs);
		color: var(--muted);
		border: 1px solid rgba(28, 25, 23, 0.08);
	}

	.quality-score {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
	}

	.preview-mode {
		margin-left: var(--space-2);
	}

	.quality-strengths {
		margin-top: var(--space-1);
		font-size: var(--text-xs);
		color: var(--success);
	}

	/* Responsive adjustments */
	@media (max-width: 640px) {
		.skeleton-preview {
			padding: var(--space-4);
		}

		.skeleton-header {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.bases-grid {
			flex-direction: column;
		}

		.relocation-chip {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.relocation-route {
			align-self: center;
		}

		.relocation-details {
			align-self: center;
			gap: var(--space-2);
		}

		.timeline-day {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.day-connector {
			display: none;
		}
	}
</style>