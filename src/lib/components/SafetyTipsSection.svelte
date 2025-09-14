<script lang="ts">
	import type { ItineraryResponse } from '../types';

	export let itinerary: ItineraryResponse;
	export let currentDay: number | undefined = undefined;
	export let currentHub: string | undefined = undefined;

	// Local Intel keywords to highlight
	const LOCAL_INTEL_KEYWORDS = [
		'local', 'locals', 'insider', 'secret', 'hidden', 'neighborhood', 'district',
		'authentic', 'traditional', 'cultural', 'etiquette', 'customs', 'protocol',
		'avoid', 'watch out', 'be careful', 'tip', 'suggestion', 'recommend',
		'peak hours', 'rush hour', 'crowded', 'quiet', 'best time',
		'cash only', 'credit card', 'payment', 'currency', 'exchange',
		'dress code', 'appropriate', 'modest', 'formal', 'casual'
	];

	// Get relevant tips based on current context
	$: relevantTips = getRelevantTips();

	function getRelevantTips() {
		const tips = [];
		
		// Add general logistics tips
		if (itinerary.logistics?.transit_tips?.length) {
			tips.push({
				title: 'Getting Around',
				tips: itinerary.logistics.transit_tips,
				type: 'transit'
			});
		}

		if (itinerary.logistics?.safety_etiquette?.length) {
			tips.push({
				title: 'Local Tips & Safety',
				tips: itinerary.logistics.safety_etiquette,
				type: 'safety'
			});
		}

		// Add day-specific tips if currentDay is provided
		if (currentDay && itinerary.daily_plan) {
			const dayPlan = itinerary.daily_plan.find(day => day.day_index === currentDay);
			if (dayPlan?.logistics?.transit_tips?.length) {
				tips.push({
					title: `Day ${currentDay} - Getting Around`,
					tips: dayPlan.logistics.transit_tips,
					type: 'day_transit'
				});
			}
			if (dayPlan?.logistics?.safety_etiquette?.length) {
				tips.push({
					title: `Day ${currentDay} - Local Intel`,
					tips: dayPlan.logistics.safety_etiquette,
					type: 'day_safety'
				});
			}
		}

		// Add hub-specific tips if currentHub is provided
		if (currentHub && itinerary.daily_plan) {
			const hubDays = itinerary.daily_plan.filter(day => 
				day.base_location === currentHub && !day.is_travel_day
			);
			
			const hubTips = hubDays.flatMap(day => [
				...(day.logistics?.transit_tips || []),
				...(day.logistics?.safety_etiquette || [])
			]);

			if (hubTips.length > 0) {
				tips.push({
					title: `${currentHub} - Local Intel`,
					tips: [...new Set(hubTips)], // Remove duplicates
					type: 'hub_specific'
				});
			}
		}

		return tips;
	}

	function highlightLocalIntel(text: string): string {
		let highlightedText = text;
		
		LOCAL_INTEL_KEYWORDS.forEach(keyword => {
			const regex = new RegExp(`\\b(${keyword})\\b`, 'gi');
			highlightedText = highlightedText.replace(regex, '<mark class="local-intel">$1</mark>');
		});

		return highlightedText;
	}

	function getTipIcon(type: string): string {
		switch (type) {
			case 'transit':
			case 'day_transit':
				return '🚇';
			case 'safety':
			case 'day_safety':
				return '⚡';
			case 'hub_specific':
				return '💡';
			default:
				return '💡';
		}
	}
</script>

{#if relevantTips.length > 0}
	<section class="safety-tips-section">
		<header class="section-header">
			<h3 class="section-title">Travel Tips</h3>
			{#if currentDay || currentHub}
				<span class="context-badge">
					{#if currentDay}Day {currentDay}{/if}
					{#if currentDay && currentHub} • {/if}
					{#if currentHub}{currentHub}{/if}
				</span>
			{/if}
		</header>

		<div class="tips-grid">
			{#each relevantTips as tipGroup}
				<div class="tip-group" data-type={tipGroup.type}>
					<div class="tip-header">
						<span class="tip-icon">{getTipIcon(tipGroup.type)}</span>
						<h4 class="tip-title">{tipGroup.title}</h4>
					</div>
					
					<ul class="tip-list">
						{#each tipGroup.tips as tip}
							<li class="tip-item">
								<!-- svelte-ignore svelte/no-at-html-tags -->
								{@html highlightLocalIntel(tip)}
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.safety-tips-section {
		background: var(--paper);
		border: 1px solid rgba(28, 25, 23, 0.08);
		border-radius: var(--r-xl);
		padding: var(--space-5);
		margin: var(--space-6) 0;
		box-shadow: var(--shadow-sm);
	}

	.section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-4);
		padding-bottom: var(--space-3);
		border-bottom: 1px dashed rgba(28, 25, 23, 0.15);
	}

	.section-title {
		font-family: var(--font-heading);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--ink);
		margin: 0;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.context-badge {
		background: var(--accent-wash);
		color: var(--accent);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-full);
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		border: 1px solid var(--accent-border);
	}

	.tips-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: var(--space-4);
	}

	.tip-group {
		background: var(--surface);
		border: 1px solid rgba(28, 25, 23, 0.06);
		border-radius: var(--r-lg);
		padding: var(--space-4);
		transition: all var(--duration-fast) var(--ease-out);
	}

	.tip-group:hover {
		border-color: var(--accent-border);
		box-shadow: var(--shadow-sm);
	}

	.tip-group[data-type="safety"],
	.tip-group[data-type="day_safety"] {
		border-left: 3px solid var(--warning);
		background: rgba(245, 158, 11, 0.02);
	}

	.tip-group[data-type="hub_specific"] {
		border-left: 3px solid var(--success);
		background: rgba(34, 197, 94, 0.02);
	}

	.tip-header {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}

	.tip-icon {
		font-size: var(--text-base);
	}

	.tip-title {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--ink);
		margin: 0;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.tip-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.tip-item {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		line-height: 1.5;
		position: relative;
		padding-left: var(--space-3);
	}

	.tip-item::before {
		content: '•';
		position: absolute;
		left: 0;
		color: var(--accent);
		font-weight: bold;
	}

	/* Local Intel highlighting */
	.tip-item :global(mark.local-intel) {
		background: var(--warning-light);
		color: var(--warning-dark);
		padding: 1px 3px;
		border-radius: 3px;
		font-weight: 600;
		font-size: 0.9em;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}

	/* Responsive adjustments */
	@media (max-width: 640px) {
		.safety-tips-section {
			padding: var(--space-4);
		}

		.section-header {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.tips-grid {
			grid-template-columns: 1fr;
			gap: var(--space-3);
		}

		.tip-group {
			padding: var(--space-3);
		}
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.tip-item :global(mark.local-intel) {
			background: #000;
			color: #fff;
			outline: 1px solid #000;
		}
	}
</style>