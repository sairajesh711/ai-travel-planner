<script lang="ts">
	import { scale, slide } from 'svelte/transition';
	import BudgetDisplay from './BudgetDisplay.svelte';
	import type { ItineraryResponse, BudgetSummary } from '$lib/types';

	export let itinerary: ItineraryResponse;
	export let compact = false;
	export let collapsible = true;
	export let defaultExpanded = false;

	let expanded = defaultExpanded;

	// Aggregate budget data from all days
	$: budgetDays = itinerary.daily_plan
		.filter(day => day.budget)
		.map(day => day.budget!);

	// Calculate trip-level aggregations
	$: tripBudget = calculateTripBudget(budgetDays);
	$: statusDistribution = calculateStatusDistribution(budgetDays);
	$: showOverview = budgetDays.length > 0;

	function calculateTripBudget(budgets: BudgetSummary[]): BudgetSummary | null {
		if (budgets.length === 0) return null;

		// Use the first day's currency (assuming consistent currency across trip)
		const currency = budgets[0].currency_local;
		
		// Sum all targets and estimates
		const totalTarget = budgets.reduce((sum, b) => sum + b.target_local, 0);
		const totalEstimate = budgets.reduce((sum, b) => sum + b.estimate_local_p75, 0);
		
		// Calculate optional min/max if all days have them
		const hasMinMax = budgets.every(b => b.estimate_local_min && b.estimate_local_max);
		const totalMin = hasMinMax 
			? budgets.reduce((sum, b) => sum + (b.estimate_local_min || 0), 0)
			: undefined;
		const totalMax = hasMinMax 
			? budgets.reduce((sum, b) => sum + (b.estimate_local_max || 0), 0)
			: undefined;

		// Calculate variance percentage
		const variancePct = ((totalEstimate - totalTarget) / totalTarget) * 100;

		// Determine overall status
		let status: 'UNDER' | 'ON' | 'OVER';
		if (variancePct < -15) {
			status = 'UNDER';
		} else if (variancePct > 10) {
			status = 'OVER';
		} else {
			status = 'ON';
		}

		// Calculate confidence (average)
		const confidenceScores = budgets.map(b => {
			switch (b.confidence) {
				case 'high': return 3;
				case 'med': return 2;
				case 'low': return 1;
				default: return 1;
			}
		});
		const avgConfidence = confidenceScores.reduce((sum, score) => sum + score, 0) / confidenceScores.length;
		const confidence: 'high' | 'med' | 'low' = avgConfidence >= 2.5 ? 'high' : avgConfidence >= 1.5 ? 'med' : 'low';

		return {
			currency_local: currency,
			target_local: totalTarget,
			estimate_local_min: totalMin,
			estimate_local_max: totalMax,
			estimate_local_p75: totalEstimate,
			variance_pct: variancePct,
			status,
			confidence
		};
	}

	function calculateStatusDistribution(budgets: BudgetSummary[]) {
		const distribution = { UNDER: 0, ON: 0, OVER: 0 };
		budgets.forEach(budget => {
			distribution[budget.status]++;
		});
		return distribution;
	}

	function getStatusColor(status: string) {
		switch (status) {
			case 'UNDER':
			case 'ON':
				return 'var(--success)';
			case 'OVER':
				return 'var(--danger)';
			default:
				return 'var(--muted)';
		}
	}

	function getStatusLabel(status: string) {
		switch (status) {
			case 'UNDER': return 'Under Budget';
			case 'ON': return 'On Target';
			case 'OVER': return 'Over Budget';
			default: return 'Unknown';
		}
	}
</script>

{#if showOverview}
	<div 
		class="budget-overview {compact ? 'compact' : 'detailed'} {collapsible ? 'collapsible' : ''}"
		in:scale={{ duration: 300, start: 0.95 }}
	>
		{#if collapsible}
			<!-- Collapsible Header -->
			<button 
				class="overview-toggle btn btn-ghost"
				on:click={() => expanded = !expanded}
				aria-expanded={expanded}
				aria-controls="budget-content"
			>
				<div class="toggle-content">
					<div class="toggle-title">
						<span class="toggle-icon">💰</span>
						<span class="toggle-text">Budget Overview</span>
						<span class="toggle-badge">
							{budgetDays.length} day{budgetDays.length === 1 ? '' : 's'}
						</span>
					</div>
					<svg 
						class="chevron {expanded ? 'expanded' : ''}" 
						viewBox="0 0 16 16" 
						aria-hidden="true"
					>
						<path
							d="M6 4l4 4-4 4"
							stroke="currentColor"
							stroke-width="1.5"
							fill="none"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</div>
			</button>
		{:else if !compact}
			<div class="overview-header">
				<h2 class="overview-title">Trip Budget Overview</h2>
				<p class="overview-subtitle">
					Budget insights across {budgetDays.length} day{budgetDays.length === 1 ? '' : 's'}
				</p>
			</div>
		{/if}

		{#if !collapsible || expanded}
			<div 
				class="overview-content"
				id="budget-content"
				transition:slide={{ duration: 300 }}
			>
				<!-- Main Budget Display -->
				{#if tripBudget}
					<div class="main-budget">
						<BudgetDisplay budget={tripBudget} {compact} />
					</div>
				{/if}

			<!-- Status Distribution -->
			{#if !compact && Object.values(statusDistribution).some(count => count > 0)}
				<div class="status-distribution">
					<h3 class="distribution-title">Daily Breakdown</h3>
					<div class="status-chips">
						{#each Object.entries(statusDistribution) as [status, count]}
							{#if count > 0}
								<div 
									class="status-chip"
									style="--status-color: {getStatusColor(status)}"
								>
									<div class="status-indicator"></div>
									<span class="status-count">{count}</span>
									<span class="status-label">
										{getStatusLabel(status)}
									</span>
								</div>
							{/if}
						{/each}
					</div>
					
					<!-- Visual breakdown bar -->
					<div class="breakdown-bar">
						{#each Object.entries(statusDistribution) as [status, count]}
							{#if count > 0}
								<div 
									class="breakdown-segment"
									style="
										--segment-width: {(count / budgetDays.length) * 100}%;
										--segment-color: {getStatusColor(status)};
									"
									title="{count} day{count === 1 ? '' : 's'} {getStatusLabel(status).toLowerCase()}"
								></div>
							{/if}
						{/each}
					</div>
				</div>
			{/if}

			<!-- Compact status summary -->
			{#if compact}
				<div class="compact-summary">
					<span class="summary-text">
						{budgetDays.length} day{budgetDays.length === 1 ? '' : 's'} with budget data
					</span>
					{#if tripBudget}
						<div 
							class="summary-indicator"
							style="--status-color: {getStatusColor(tripBudget.status)}"
							title="Overall trip status: {getStatusLabel(tripBudget.status)}"
						>
							<div class="indicator-dot"></div>
						</div>
					{/if}
				</div>
			{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.budget-overview {
		background: var(--surface);
		border: 1px solid rgba(28, 25, 23, 0.08);
		border-radius: var(--r-xl);
		padding: var(--space-6);
		margin-bottom: var(--space-6);
		transition: all var(--duration-normal) var(--ease-out);
	}

	.budget-overview:hover {
		background: var(--surface-hover);
		box-shadow: var(--shadow-sm);
	}

	.budget-overview.compact {
		padding: var(--space-4);
		margin-bottom: var(--space-4);
	}

	.budget-overview.collapsible {
		padding: 0;
	}

	/* Collapsible Toggle */
	.overview-toggle {
		width: 100%;
		padding: var(--space-4);
		justify-content: space-between;
		text-align: left;
		border-radius: var(--r-xl);
		transition: all var(--duration-fast) var(--ease-out);
	}

	.overview-toggle:hover {
		background: var(--surface-hover);
	}

	.toggle-content {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
	}

	.toggle-title {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.toggle-icon {
		font-size: var(--text-lg);
	}

	.toggle-text {
		font-family: var(--font-heading);
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--ink);
	}

	.toggle-badge {
		font-size: var(--text-xs);
		color: var(--muted);
		background: var(--surface);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-sm);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.chevron {
		width: 16px;
		height: 16px;
		color: var(--muted);
		transition: transform var(--duration-normal) var(--ease-out);
		transform: rotate(90deg);
	}

	.chevron.expanded {
		transform: rotate(270deg);
	}

	/* Content spacing adjustment for collapsible */
	.collapsible .overview-content {
		padding: 0 var(--space-4) var(--space-4) var(--space-4);
	}

	/* Header */
	.overview-header {
		margin-bottom: var(--space-5);
		text-align: center;
	}

	.overview-title {
		font-family: var(--font-heading);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--ink);
		margin: 0 0 var(--space-1) 0;
	}

	.overview-subtitle {
		font-size: var(--text-sm);
		color: var(--muted);
		margin: 0;
	}

	/* Content */
	.overview-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.main-budget {
		flex: 1;
	}

	/* Status Distribution */
	.status-distribution {
		border-top: 1px dashed rgba(28, 25, 23, 0.1);
		padding-top: var(--space-5);
	}

	.distribution-title {
		font-family: var(--font-heading);
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--ink);
		margin: 0 0 var(--space-3) 0;
	}

	.status-chips {
		display: flex;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
		flex-wrap: wrap;
	}

	.status-chip {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: rgba(var(--status-color), 0.1);
		border: 1px solid rgba(var(--status-color), 0.2);
		border-radius: var(--r-lg);
		font-size: var(--text-sm);
		transition: all var(--duration-fast) var(--ease-out);
	}

	.status-chip:hover {
		background: rgba(var(--status-color), 0.15);
		transform: translateY(-1px);
	}

	.status-indicator {
		width: 8px;
		height: 8px;
		background: var(--status-color);
		border-radius: 50%;
		flex-shrink: 0;
	}

	.status-count {
		font-weight: 600;
		color: var(--ink);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}

	.status-label {
		color: var(--muted);
		font-size: var(--text-xs);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	/* Breakdown Bar */
	.breakdown-bar {
		display: flex;
		height: 8px;
		background: var(--surface);
		border-radius: var(--r-sm);
		overflow: hidden;
		gap: 1px;
	}

	.breakdown-segment {
		width: var(--segment-width);
		background: var(--segment-color);
		transition: all var(--duration-normal) var(--ease-out);
	}

	.breakdown-segment:hover {
		opacity: 0.8;
		transform: scaleY(1.2);
	}

	/* Compact Summary */
	.compact-summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.summary-text {
		font-size: var(--text-xs);
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.summary-indicator {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.indicator-dot {
		width: 6px;
		height: 6px;
		background: var(--status-color);
		border-radius: 50%;
		animation: pulse 2s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% {
			opacity: 1;
		}
		50% {
			opacity: 0.6;
		}
	}

	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.overview-content {
			gap: var(--space-4);
		}

		.status-chips {
			flex-direction: column;
			gap: var(--space-2);
		}

		.status-chip {
			justify-content: space-between;
		}

		.compact-summary {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.budget-overview {
			border: 2px solid rgba(28, 25, 23, 0.2);
		}

		.status-chip {
			border-width: 2px;
		}

		.breakdown-bar {
			border: 1px solid rgba(28, 25, 23, 0.3);
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.budget-overview {
			transition: none;
		}

		.status-chip {
			transition: none;
		}

		.status-chip:hover {
			transform: none;
		}

		.breakdown-segment {
			transition: none;
		}

		.indicator-dot {
			animation: none;
		}
	}

	/* Print styles */
	@media print {
		.budget-overview {
			background: transparent;
			border: 1px solid #000;
			box-shadow: none;
		}

		.status-chips {
			flex-direction: column;
		}

		.breakdown-bar {
			background: #f0f0f0;
		}
	}
</style>