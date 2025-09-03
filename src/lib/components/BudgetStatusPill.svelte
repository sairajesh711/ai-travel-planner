<script lang="ts">
	import type { BudgetSummary } from '$lib/types';
	import { FeatureFlags } from '$lib/utils/feature-flags';

	export let budget: BudgetSummary;
	export let compact = false;

	// Format variance for display
	$: varianceText = budget.variance_pct >= 0 
		? `+${budget.variance_pct.toFixed(0)}%` 
		: `${budget.variance_pct.toFixed(0)}%`;

	// Status styling
	$: statusClass = `status-${budget.status.toLowerCase()}`;
	
	// Tooltip content
	$: tooltipContent = compact
		? `${budget.status}: ${varianceText} vs target (${budget.confidence} confidence)`
		: `Target: ${budget.target_local.toFixed(0)} ${budget.currency_local}\nEstimate: ${budget.estimate_local_p75.toFixed(0)} ${budget.currency_local}\nVariance: ${varianceText}\nConfidence: ${budget.confidence}`;

	$: shouldShow = FeatureFlags.budgetStructured && budget;
</script>

{#if shouldShow}
	<div 
		class="budget-pill {statusClass} {compact ? 'compact' : ''}"
		title={tooltipContent}
		role="status" 
		aria-label="Budget status: {budget.status}, {varianceText} variance"
	>
		{#if !compact}
			<span class="pill-label">{budget.status}</span>
		{/if}
		<span class="pill-variance">{varianceText}</span>
		{#if !compact}
			<span class="pill-confidence" aria-label="Confidence: {budget.confidence}">
				{budget.confidence === 'high' ? '✓' : budget.confidence === 'med' ? '~' : '?'}
			</span>
		{:else}
			<span class="pill-confidence-compact" aria-label="Confidence: {budget.confidence}">
				{budget.confidence === 'high' ? '✓' : budget.confidence === 'med' ? '~' : '?'}
			</span>
		{/if}
	</div>
{/if}

<style>
	.budget-pill {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 8px;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
		border: 1px solid transparent;
		transition: all 0.2s ease;
	}

	.budget-pill.compact {
		padding: 2px 6px;
		font-size: 0.7rem;
		min-width: 36px;
		justify-content: center;
	}

	/* UNDER/ON status - green */
	.budget-pill.status-under,
	.budget-pill.status-on {
		background: rgba(5, 150, 105, 0.1);
		color: #047857;
		border-color: rgba(5, 150, 105, 0.2);
	}

	.budget-pill.status-under:hover,
	.budget-pill.status-on:hover {
		background: rgba(5, 150, 105, 0.15);
	}

	/* OVER status - amber/red based on severity */
	.budget-pill.status-over {
		background: rgba(245, 101, 101, 0.1);
		color: #dc2626;
		border-color: rgba(245, 101, 101, 0.2);
	}

	.budget-pill.status-over:hover {
		background: rgba(245, 101, 101, 0.15);
	}

	.pill-label {
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.025em;
	}

	.pill-variance {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.pill-confidence,
	.pill-confidence-compact {
		font-size: 0.7rem;
		font-weight: 700;
		opacity: 0.8;
		line-height: 1;
	}

	.pill-confidence-compact {
		font-size: 0.6rem;
		margin-left: 2px;
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.budget-pill.status-under,
		.budget-pill.status-on {
			background: white;
			border: 2px solid #047857;
			color: #047857;
		}

		.budget-pill.status-over {
			background: white;
			border: 2px solid #dc2626;
			color: #dc2626;
		}
	}

	/* Focus/hover states for accessibility */
	.budget-pill:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.budget-pill {
			transition: none;
		}
	}
</style>