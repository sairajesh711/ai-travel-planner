<script lang="ts">
	import { scale } from 'svelte/transition';
	import type { BudgetSummary } from '$lib/types';

	export let budget: BudgetSummary;
	export let compact = false; // For use in day headers vs detailed view

	$: statusColor = getStatusColor(budget.status);
	$: confidenceIcon = getConfidenceIcon(budget.confidence);
	
	function getStatusColor(status: string) {
		switch (status) {
			case 'UNDER':
				return 'text-green-600 bg-green-50 border-green-200';
			case 'ON':
				return 'text-green-600 bg-green-50 border-green-200';
			case 'OVER':
				return 'text-red-600 bg-red-50 border-red-200';
			default:
				return 'text-slate-600 bg-slate-50 border-slate-200';
		}
	}
	
	function getConfidenceIcon(confidence: string) {
		switch (confidence) {
			case 'high': return '✓';
			case 'med': return '~';
			case 'low': return '?';
			default: return '?';
		}
	}
	
	function formatCurrency(amount: number, currency: string) {
		try {
			return new Intl.NumberFormat('en-US', { 
				style: 'currency', 
				currency: currency,
				minimumFractionDigits: 0,
				maximumFractionDigits: 0
			}).format(amount);
		} catch {
			// Fallback for unsupported currencies
			return `${currency} ${Math.round(amount).toLocaleString()}`;
		}
	}
	
	function getStatusText(status: string, variance: number) {
		const absVariance = Math.abs(variance);
		switch (status) {
			case 'UNDER':
				return `${absVariance.toFixed(1)}% under budget`;
			case 'ON':
				return variance >= 0 
					? `${variance.toFixed(1)}% on target`
					: `${absVariance.toFixed(1)}% under budget`;
			case 'OVER':
				return `${absVariance.toFixed(1)}% over budget`;
			default:
				return 'Budget unknown';
		}
	}

	let showTooltip = false;
	let tooltipTimeout: number;

	function showTooltipDelayed() {
		clearTimeout(tooltipTimeout);
		tooltipTimeout = setTimeout(() => showTooltip = true, 500);
	}

	function hideTooltip() {
		clearTimeout(tooltipTimeout);
		showTooltip = false;
	}
</script>

{#if compact}
	<!-- Compact view for day headers -->
	<div 
		class="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border {statusColor} text-xs font-medium"
		on:mouseenter={showTooltipDelayed}
		on:mouseleave={hideTooltip}
		role="tooltip"
		aria-label="Budget: {getStatusText(budget.status, budget.variance_pct)}"
	>
		<span class="font-mono">
			{formatCurrency(budget.estimate_local_p75, budget.currency_local)}
		</span>
		<span class="opacity-60">/</span>
		<span class="font-mono opacity-80">
			{formatCurrency(budget.target_local, budget.currency_local)}
		</span>
		<span class="confidence-badge opacity-75" title="Confidence: {budget.confidence}">
			{confidenceIcon}
		</span>

		{#if showTooltip}
			<div 
				class="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-slate-900 text-white text-xs rounded-lg px-3 py-2 whitespace-nowrap z-50 shadow-lg"
				transition:scale={{ duration: 150 }}
			>
				<div class="space-y-1">
					<div class="font-medium">{getStatusText(budget.status, budget.variance_pct)}</div>
					{#if budget.estimate_local_min && budget.estimate_local_max}
						<div class="opacity-90">
							Range: {formatCurrency(budget.estimate_local_min, budget.currency_local)} - 
							{formatCurrency(budget.estimate_local_max, budget.currency_local)}
						</div>
					{/if}
					<div class="opacity-75">Confidence: {budget.confidence}</div>
				</div>
				<!-- Tooltip arrow -->
				<div class="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-900"></div>
			</div>
		{/if}
	</div>
{:else}
	<!-- Detailed view for day content -->
	<div class="budget-summary card p-4 space-y-4">
		<div class="flex items-center justify-between">
			<h3 class="font-heading text-lg font-semibold text-slate-800">Daily Budget</h3>
			<div class="flex items-center gap-2">
				<span class="px-2 py-1 rounded-lg border text-xs font-medium {statusColor}">
					{budget.status}
				</span>
				<span class="confidence-badge text-xs opacity-75" title="Data confidence: {budget.confidence}">
					{confidenceIcon}
				</span>
			</div>
		</div>

		<!-- Main budget comparison -->
		<div class="grid grid-cols-2 gap-4">
			<div class="space-y-2">
				<div class="text-sm font-medium text-slate-600">Estimated Spend</div>
				<div class="text-2xl font-mono font-bold text-slate-900">
					{formatCurrency(budget.estimate_local_p75, budget.currency_local)}
				</div>
			</div>
			<div class="space-y-2">
				<div class="text-sm font-medium text-slate-600">Target Budget</div>
				<div class="text-2xl font-mono font-bold text-slate-700">
					{formatCurrency(budget.target_local, budget.currency_local)}
				</div>
			</div>
		</div>

		<!-- Status indicator -->
		<div class="p-3 rounded-lg border {statusColor}">
			<div class="flex items-center justify-between">
				<span class="font-medium">
					{getStatusText(budget.status, budget.variance_pct)}
				</span>
				<span class="font-mono text-sm">
					{budget.variance_pct >= 0 ? '+' : ''}{budget.variance_pct.toFixed(1)}%
				</span>
			</div>
		</div>

		<!-- Range information (if available) -->
		{#if budget.estimate_local_min && budget.estimate_local_max}
			<div class="space-y-2">
				<div class="text-sm font-medium text-slate-600">Estimated Range</div>
				<div class="flex justify-between items-center text-sm font-mono">
					<span class="text-green-600">
						Min: {formatCurrency(budget.estimate_local_min, budget.currency_local)}
					</span>
					<span class="text-red-600">
						Max: {formatCurrency(budget.estimate_local_max, budget.currency_local)}
					</span>
				</div>
				<!-- Visual range bar -->
				<div class="relative h-2 bg-slate-200 rounded-full overflow-hidden">
					<div 
						class="absolute left-0 h-full bg-gradient-to-r from-green-400 to-red-400 rounded-full"
						style="width: 100%"
					></div>
					<div 
						class="absolute h-full w-1 bg-slate-900 rounded-full"
						style="left: {((budget.estimate_local_p75 - budget.estimate_local_min) / (budget.estimate_local_max - budget.estimate_local_min)) * 100}%"
					></div>
				</div>
			</div>
		{/if}

		<!-- Confidence indicator -->
		<div class="flex items-center gap-2 text-xs text-slate-500">
			<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
			</svg>
			<span>
				Data confidence: 
				<strong class="capitalize">{budget.confidence}</strong>
				{#if budget.confidence === 'high'}
					- Complete pricing data available
				{:else if budget.confidence === 'med'}
					- Partial pricing data, some estimates
				{:else}
					- Limited data, rough estimates only
				{/if}
			</span>
		</div>
	</div>
{/if}

<style>
	.confidence-badge {
		font-family: monospace;
		font-weight: bold;
	}
</style>