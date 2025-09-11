<script lang="ts">
	import type { ItineraryResponse } from '../types';
	import HubChip from './HubChip.svelte';
	import { getPatternDisplayText } from '../hooks/useJobPolling';

	export let itinerary: ItineraryResponse;
	export let collapsed = false;

	// Validate itinerary data to prevent corrupted rendering
	$: isValidItinerary = itinerary && 
		itinerary.destination && 
		itinerary.total_days && 
		itinerary.daily_plan && 
		Array.isArray(itinerary.daily_plan) && 
		itinerary.daily_plan.length > 0;

	// Calculate trip summary data
	$: totalBases = itinerary?.unique_bases?.length || 0;
	$: patternText = getPatternDisplayText(itinerary?.trip_architecture?.pattern || '');
	
	// Dynamic personality for trip characteristics
	$: tripPersonality = isValidItinerary ? getTripPersonality() : '';
	$: basesPersonality = isValidItinerary ? getBasesPersonality(totalBases) : '';
	$: activitiesPersonality = isValidItinerary ? getActivitiesPersonality() : '';
	
	function getTripPersonality(): string {
		if (!isValidItinerary) return '';
		const days = itinerary.total_days;
		const travelers = itinerary.travelers_count || 1;
		
		if (days <= 3) return travelers === 1 ? 'A quick solo escape! 🌟' : 'Perfect for a short getaway together!';
		if (days <= 7) return travelers === 1 ? 'Your week-long adventure awaits!' : 'A beautiful week of shared discoveries!';
		return travelers === 1 ? 'An epic solo journey ahead! 🗺️' : 'Your grand adventure story begins!';
	}
	
	function getBasesPersonality(bases: number): string {
		if (bases === 1) return 'One perfect home base to explore from! 🏡';
		if (bases === 2) return 'Two bases - the perfect balance! 🎯';
		return `${bases} bases - you\'re going to see so much! ✨`;
	}
	
	function getActivitiesPersonality(): string {
		if (!isValidItinerary) return '';
		const total = itinerary.daily_plan.reduce((sum, day) => sum + (day.activities?.length || 0), 0);
		if (total <= 10) return 'Perfectly paced with quality experiences!';
		if (total <= 20) return 'A great mix of must-sees and hidden gems!';
		return 'Packed with incredible experiences!';
	}
	
	// Group daily plans by base location with nights calculation
	$: basesSummary = isValidItinerary ? itinerary.daily_plan.reduce((bases, day) => {
		const base = day.base_location;
		if (!bases[base]) {
			bases[base] = { nights: 0, days: 0, activities: 0 };
		}
		bases[base].days++;
		if (!day.is_travel_day) {
			bases[base].nights++;
		}
		bases[base].activities += day.activities?.length || 0;
		return bases;
	}, {} as Record<string, { nights: number, days: number, activities: number }>) : {};

	$: topActivities = isValidItinerary ? itinerary.daily_plan
		.flatMap(day => day.activities || [])
		.filter(activity => activity.category)
		.reduce((acc, activity) => {
			acc[activity.category] = (acc[activity.category] || 0) + 1;
			return acc;
		}, {} as Record<string, number>) : {};

	$: topCategories = Object.entries(topActivities)
		.sort(([,a], [,b]) => b - a)
		.slice(0, 3)
		.map(([category]) => category);

	function toggleCollapse() {
		collapsed = !collapsed;
	}
</script>

{#if isValidItinerary}
<div class="trip-glance" class:collapsed>
	<header class="glance-header">
		<div class="header-content">
			<div class="title-with-personality">
				<h2 class="glance-title">Your adventure snapshot</h2>
				<p class="trip-personality">{tripPersonality}</p>
			</div>
			<div class="glance-stats">
				<span class="stat">{itinerary.total_days} days</span>
				<span class="stat-divider">•</span>
				<span class="stat">{totalBases} base{totalBases !== 1 ? 's' : ''}</span>
				<span class="stat-divider">•</span>
				<span class="stat">{patternText}</span>
			</div>
		</div>
		<button 
			class="collapse-toggle" 
			on:click={toggleCollapse}
			aria-label={collapsed ? 'Expand trip overview' : 'Collapse trip overview'}
		>
			<svg viewBox="0 0 24 24" class="toggle-icon" aria-hidden="true">
				<path d="M19 9l-7 7-7-7" stroke="currentColor" fill="none" stroke-width="2"/>
			</svg>
		</button>
	</header>

	{#if !collapsed}
		<div class="glance-content">
			<!-- Bases Overview -->
			<section class="bases-section">
				<div class="section-header-with-personality">
					<h3 class="section-title">Your bases</h3>
					<p class="section-personality">{basesPersonality}</p>
				</div>
				<div class="bases-grid">
					{#each Object.entries(basesSummary) as [base, stats]}
						<HubChip 
							name={base} 
							nights={stats.nights}
							days={stats.days}
							theme={stats.nights > 2 ? 'Extended stay' : 'Quick visit'}
						/>
					{/each}
				</div>
			</section>

			<!-- Activity Highlights -->
			{#if topCategories.length > 0}
				<section class="activities-section">
					<div class="section-header-with-personality">
						<h3 class="section-title">Your interests come alive</h3>
						<p class="section-personality">{activitiesPersonality}</p>
					</div>
					<div class="activity-tags">
						{#each topCategories as category}
							<span class="activity-tag">{category}</span>
						{/each}
					</div>
				</section>
			{/if}

			<!-- Quick Stats -->
			<section class="stats-section">
				<div class="stats-intro">
					<p class="stats-personality">Here's what we've crafted for you... ✨</p>
				</div>
				<div class="quick-stats">
					<div class="stat-item">
						<span class="stat-value">{itinerary.daily_plan.reduce((sum, day) => sum + (day.activities?.length || 0), 0)}</span>
						<span class="stat-label">experiences</span>
					</div>
					<div class="stat-item">
						<span class="stat-value">{itinerary.daily_plan.filter(day => day.is_travel_day).length}</span>
						<span class="stat-label">travel days</span>
					</div>
					<div class="stat-item">
						<span class="stat-value">{itinerary.travelers_count || 1}</span>
						<span class="stat-label">adventurer{(itinerary.travelers_count || 1) !== 1 ? 's' : ''}</span>
					</div>
				</div>
			</section>
		</div>
	{/if}
</div>
{/if}

<style>
	.trip-glance {
		background: var(--paper);
		border: 1px solid rgba(28, 25, 23, 0.12);
		border-radius: var(--r-xl);
		margin-bottom: var(--space-6);
		overflow: hidden;
		transition: all var(--duration-normal) var(--ease-out);
		box-shadow: var(--shadow-sm);
	}

	.trip-glance.collapsed {
		margin-bottom: var(--space-4);
	}

	.glance-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-4) var(--space-5);
		border-bottom: 1px solid rgba(28, 25, 23, 0.08);
		background: rgba(250, 250, 249, 0.5);
	}

	.trip-glance.collapsed .glance-header {
		border-bottom: none;
	}

	.header-content {
		flex: 1;
	}

	.title-with-personality {
		margin-bottom: var(--space-3);
	}

	.glance-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.3deg);
	}

	.trip-personality {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	.glance-stats {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
	}

	.stat {
		font-weight: 500;
	}

	.stat-divider {
		opacity: 0.5;
	}

	.collapse-toggle {
		background: none;
		border: none;
		padding: var(--space-2);
		color: var(--muted);
		cursor: pointer;
		border-radius: var(--r-md);
		transition: all var(--duration-fast) var(--ease-out);
	}

	.collapse-toggle:hover {
		background: rgba(28, 25, 23, 0.05);
		color: var(--accent);
	}

	.toggle-icon {
		width: 20px;
		height: 20px;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.trip-glance.collapsed .toggle-icon {
		transform: rotate(-90deg);
	}

	.glance-content {
		padding: var(--space-5);
		animation: expandContent var(--duration-normal) var(--ease-out);
	}

	@keyframes expandContent {
		from {
			opacity: 0;
			transform: translateY(-10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.section-header-with-personality {
		margin-bottom: var(--space-4);
	}

	.section-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-1) 0;
		transform: rotate(-0.2deg);
	}

	.section-personality {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--muted);
		margin: 0;
		font-style: italic;
		opacity: 0.8;
	}

	.bases-section {
		margin-bottom: var(--space-5);
	}

	.bases-grid {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.activities-section {
		margin-bottom: var(--space-5);
	}

	.activity-tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.activity-tag {
		background: var(--accent-wash);
		color: var(--accent);
		padding: var(--space-1) var(--space-3);
		border-radius: var(--r-full);
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 500;
		border: 1px solid var(--accent-border);
	}

	.stats-intro {
		text-align: center;
		margin-bottom: var(--space-4);
	}

	.stats-personality {
		font-family: var(--font-handwriting);
		font-size: var(--text-base);
		color: var(--accent);
		margin: 0;
		transform: rotate(-0.2deg);
	}

	.quick-stats {
		display: flex;
		justify-content: space-around;
		gap: var(--space-4);
	}

	.stat-item {
		text-align: center;
		flex: 1;
	}

	.stat-value {
		display: block;
		font-family: var(--font-mono);
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--accent);
		margin-bottom: var(--space-1);
	}

	.stat-label {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	/* Mobile responsive */
	@media (max-width: 640px) {
		.glance-header {
			padding: var(--space-3) var(--space-4);
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.collapse-toggle {
			align-self: flex-end;
			margin-top: -30px;
		}

		.glance-content {
			padding: var(--space-4);
		}

		.glance-stats {
			flex-wrap: wrap;
		}

		.bases-grid {
			flex-direction: column;
		}

		.quick-stats {
			flex-direction: column;
			gap: var(--space-3);
		}

		.stat-item {
			display: flex;
			align-items: center;
			justify-content: space-between;
			text-align: left;
		}

		.stat-value {
			margin-bottom: 0;
			margin-right: var(--space-2);
		}
	}

	/* Reduce motion preferences */
	@media (prefers-reduced-motion: reduce) {
		.glance-content {
			animation: none;
		}

		.toggle-icon,
		.collapse-toggle {
			transition: none;
		}
	}
</style>