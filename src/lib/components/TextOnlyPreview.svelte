<script lang="ts">
	import type { SkeletonPreview, QualityAssessment } from '../types';
	import { getPatternDisplayText } from '../hooks/useJobPolling';
	
	export let skeleton: SkeletonPreview;
	export let quality: QualityAssessment;
	
	$: patternText = getPatternDisplayText(skeleton.architecture.pattern);
</script>

<!-- Text-Only Skeleton Preview -->
<div class="text-preview">
	<!-- Simple Header -->
	<header class="text-header">
		<h3 class="pattern-title">{patternText}</h3>
		<p class="duration">{skeleton.timeline.length} days</p>
	</header>

	<!-- Simple Bases List -->
	<section class="bases-simple">
		<h4 class="section-label">Bases:</h4>
		<p class="bases-list">
			{skeleton.unique_bases.join(', ')}
		</p>
	</section>

	<!-- Architecture Rationale -->
	<section class="rationale-simple">
		<p class="rationale">{skeleton.architecture.rationale}</p>
	</section>

	<!-- Simple Timeline -->
	<section class="timeline-simple">
		<h4 class="section-label">Timeline:</h4>
		<div class="timeline-list">
			{#each skeleton.timeline as day}
				<div class="timeline-item" class:travel={day.is_travel_day}>
					<span class="day-label">Day {day.day_index}:</span>
					{#if day.is_travel_day}
						<span class="travel-label">Travel to {day.base_location}</span>
					{:else}
						<span class="base-label">{day.base_location}</span>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- Quality Note -->
	{#if quality.score}
		<div class="quality-note">
			<p class="quality-text">Preview quality: {quality.score}/100 (text mode)</p>
		</div>
	{/if}
</div>

<style>
	/* Text-Only Preview - Simplified Journal Style */
	.text-preview {
		background: var(--paper);
		border-radius: var(--r-lg);
		padding: var(--space-5);
		margin-bottom: var(--space-6);
		border: 1px solid rgba(28, 25, 23, 0.08);
		box-shadow: var(--shadow-sm);
	}

	.text-header {
		margin-bottom: var(--space-4);
		padding-bottom: var(--space-3);
		border-bottom: 1px dashed rgba(28, 25, 23, 0.15);
	}

	.pattern-title {
		font-family: var(--font-heading);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-1) 0;
	}

	.duration {
		font-family: var(--font-handwriting);
		font-size: var(--text-base);
		color: var(--muted);
		margin: 0;
		transform: rotate(-0.5deg);
	}

	.section-label {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--ink);
		margin: 0 0 var(--space-2) 0;
	}

	.bases-simple,
	.rationale-simple,
	.timeline-simple {
		margin-bottom: var(--space-4);
	}

	.bases-list {
		font-family: var(--font-body);
		font-size: var(--text-base);
		color: var(--ink);
		margin: 0;
	}

	.rationale {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		margin: 0;
		padding-left: var(--space-3);
		border-left: 2px solid var(--accent-wash);
		font-style: italic;
	}

	.timeline-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.timeline-item {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-sm);
	}

	.timeline-item.travel {
		padding: var(--space-1) var(--space-2);
		background: var(--accent-wash);
		border-radius: var(--r-sm);
	}

	.day-label {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
		min-width: 60px;
	}

	.base-label {
		font-family: var(--font-body);
		color: var(--ink);
	}

	.travel-label {
		font-family: var(--font-body);
		color: var(--accent);
		font-weight: 500;
	}

	.quality-note {
		margin-top: var(--space-4);
		padding-top: var(--space-3);
		border-top: 1px dashed rgba(28, 25, 23, 0.15);
	}

	.quality-text {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--muted);
		margin: 0;
	}

	/* Mobile adjustments */
	@media (max-width: 640px) {
		.text-preview {
			padding: var(--space-4);
		}

		.timeline-item {
			flex-direction: column;
			align-items: flex-start;
		}
	}
</style>