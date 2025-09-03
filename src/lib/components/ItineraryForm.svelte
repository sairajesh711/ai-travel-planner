<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { ItineraryRequest, BudgetLevel, Pace, Transport } from '$lib/types';
	import { sanitizeUserInput } from '$lib/utils/security';
	import { FeatureFlags } from '$lib/utils/feature-flags';

	const dispatch = createEventDispatcher();

	// External two-way bindings (for background art updates, etc.)
	export let destination = '';
	export let start_date = new Date().toISOString().slice(0, 10);
	export let end_date = '';
	export let duration_days: number = 5;

	// Form extras
	export let interests: string[] = [];
	export let budget_level: BudgetLevel = 'moderate';
	export let pace: Pace = 'balanced';
	export let travelers_count = 1;
	export let preferred_transport: Transport[] = ['walk', 'public_transit'];
	export let max_daily_budget: number | null = null;
	export let home_currency = '';
	export let arrival_city = '';
	export let departure_city = '';

	// Interest options (monochrome, “hand-drawn” vibe via stroke SVGs)
	const INTERESTS: { key: string; label: string; svg: string }[] = [
		{ key: 'food', label: 'Food', svg: '<path d="M6 3v10m4-10v10M3 7h10" stroke-width="1.5"/>' },
		{ key: 'history', label: 'History', svg: '<path d="M3 5h10v8H3z M5 7h6" stroke-width="1.5"/>' },
		{ key: 'art', label: 'Art', svg: '<path d="M3 11c3-6 7-6 10 0M5 8h2" stroke-width="1.5"/>' },
		{ key: 'museum', label: 'Museum', svg: '<path d="M3 6l5-3 5 3v5H3z" stroke-width="1.5"/>' },
		{
			key: 'nightlife',
			label: 'Nightlife',
			svg: '<path d="M4 11l6-6 2 2-6 6z" stroke-width="1.5"/>'
		},
		{ key: 'nature', label: 'Nature', svg: '<path d="M8 3v8M5 7h6" stroke-width="1.5"/>' },
		{
			key: 'shopping',
			label: 'Shopping',
			svg: '<path d="M4 6h8l-1 6H5z M6 6V5a2 2 0 014 0v1" stroke-width="1.5"/>'
		},
		{
			key: 'beach',
			label: 'Beach',
			svg: '<path d="M3 11h10M5 9c2-3 5-3 7 0" stroke-width="1.5"/>'
		},
		{ key: 'hike', label: 'Hike', svg: '<path d="M5 11l3-6 3 6" stroke-width="1.5"/>' },
		{
			key: 'coffee',
			label: 'Coffee',
			svg: '<path d="M4 9h7a2 2 0 100-4H4v4z" stroke-width="1.5"/>'
		},
		{ key: 'bar', label: 'Bar', svg: '<path d="M4 5h8l-3 3v3" stroke-width="1.5"/>' },
		{ key: 'music', label: 'Music', svg: '<path d="M6 5v6a2 2 0 11-2-2" stroke-width="1.5"/>' }
	];

	// Transport options
	const TRANSPORT: { key: Transport; label: string; svg: string }[] = [
		{
			key: 'walk',
			label: 'Walk',
			svg: '<path d="M6 3a1 1 0 102 0 1 1 0 10-2 0z M6 5v3l-2 3m4-6l2 2 1 4" stroke-width="1.5"/>'
		},
		{
			key: 'public_transit',
			label: 'Transit',
			svg: '<path d="M4 4h8v6H4zM5 11h2m4 0h2" stroke-width="1.5"/>'
		},
		{
			key: 'train',
			label: 'Train',
			svg: '<path d="M4 4h8v6H4zM5 10l-1 2m7-2l1 2" stroke-width="1.5"/>'
		},
		{ key: 'car', label: 'Car', svg: '<path d="M4 8h8l-1-3H5zM5 10h2m4 0h2" stroke-width="1.5"/>' },
		{
			key: 'bike',
			label: 'Bike',
			svg: '<path d="M5 10a2 2 0 100-4 2 2 0 000 4zm6 0a2 2 0 100-4 2 2 0 000 4z M6 8l3-3" stroke-width="1.5"/>'
		},
		{ key: 'rideshare', label: 'Rideshare', svg: '<path d="M4 9h8m-6-3h4" stroke-width="1.5"/>' }
	];

	function toggleInterest(k: string) {
		interests = interests.includes(k) ? interests.filter((i) => i !== k) : [...interests, k];
	}
	function toggleTransport(k: Transport) {
		preferred_transport = preferred_transport.includes(k)
			? preferred_transport.filter((t) => t !== k)
			: [...preferred_transport, k];
	}

	function submit() {
		// Input validation and sanitization
		const sanitizedDestination = sanitizeUserInput(destination, 100);
		if (!sanitizedDestination.trim()) {
			alert('Please enter a destination to continue.');
			return;
		}

		// Validate date inputs  
		if (!start_date) {
			alert('Please select a start date.');
			return;
		}

		const startDate = new Date(start_date);
		const today = new Date();
		today.setHours(0, 0, 0, 0); // Compare dates only, not time
		startDate.setHours(0, 0, 0, 0);
		
		if (startDate < today) {
			alert('Start date cannot be in the past.');
			return;
		}

		if (end_date) {
			const endDate = new Date(end_date);
			endDate.setHours(0, 0, 0, 0);
			if (endDate <= startDate) {
				alert('End date must be after start date.');
				return;
			}
		}

		// Validate numeric inputs
		const validTravelers = Math.max(1, Math.min(12, Number(travelers_count) || 1));
		const validDuration = Math.max(1, Math.min(30, Number(duration_days) || 3));
		const validBudget = max_daily_budget
			? Math.max(0, Math.floor(Number(max_daily_budget)))
			: undefined;

		const base: Partial<ItineraryRequest> = {
			destination: sanitizedDestination,
			start_date,
			interests: interests.map((interest) => sanitizeUserInput(interest, 50)).filter(Boolean),
			travelers_count: validTravelers,
			budget_level,
			pace,
			language: 'en',
			preferred_transport
		};

		if (validBudget != null && !Number.isNaN(validBudget)) {
			base.max_daily_budget = validBudget;
		}

		if (home_currency) {
			base.home_currency = sanitizeUserInput(home_currency, 5);
		}

		if (FeatureFlags.hybridUI && arrival_city) {
			base.arrival_city = sanitizeUserInput(arrival_city, 100);
		}

		if (FeatureFlags.hybridUI && departure_city) {
			base.departure_city = sanitizeUserInput(departure_city, 100);
		}

		if (end_date) {
			base.end_date = end_date;
		} else {
			base.duration_days = validDuration;
		}

		dispatch('submitForm', base);
	}
</script>

<form class="form-section" on:submit|preventDefault={submit}>
	<div class="form-section-header">
		<h2 class="form-section-title">✈️ Plan Your Journey</h2>
		<p class="form-section-subtitle">Tell us about your dream destination</p>
	</div>
	
	<!-- Destination -->
	<div class="field-group">
		<label class="field-label required" for="dest">Where are you going?</label>
		<input
			id="dest"
			class="field-input"
			type="text"
			placeholder="e.g., Paris, Durban, Kyoto"
			bind:value={destination}
			on:input={() => dispatch('destinationChange', destination)}
			autocomplete="off"
		spellcheck="false"
		required
		/>
		<p class="field-hint">The background sketch adapts as you type</p>
	</div>

	<!-- Dates -->
	<div class="field-row">
		<div class="field-group">
			<label class="field-label required" for="start">Start date</label>
			<input
				id="start"
				class="field-input"
				type="date"
				bind:value={start_date}
				required
			/>
		</div>
		<div class="field-group">
			<label class="field-label" for="end">
				End date
				<span class="field-optional">(optional)</span>
			</label>
			<input
				id="end"
				class="field-input"
				type="date"
				bind:value={end_date}
				min={start_date}
			/>
		</div>
	</div>

	<!-- Duration if no end date -->
	{#if !end_date}
		<div class="field-group">
			<label class="field-label" for="dur">Trip length (days)</label>
			<input
				id="dur"
				class="field-input"
				type="number"
				min="1"
				max="30"
				bind:value={duration_days}
			/>
			<p class="field-hint">Between 1-30 days</p>
		</div>
	{/if}

	<!-- Interests grid -->
	<div class="field-group">
		<div class="field-label-row">
			<span class="field-label">Interests</span>
			<span class="field-optional">Pick a few that fit your vibe</span>
		</div>
		<div class="chips-grid">
			{#each INTERESTS as it}
				<button
					type="button"
					class="chip {interests.includes(it.key) ? 'chip-selected' : ''}"
					aria-pressed={interests.includes(it.key)}
					on:click={() => toggleInterest(it.key)}
				>
					<!-- SVG paths are hardcoded and safe from XSS -->
					<!-- svelte-ignore svelte/no-at-html-tags -->
					<svg viewBox="0 0 14 14" class="icon-stroke" aria-hidden="true" width="16" height="16">
						{@html it.svg}
					</svg>
					<span>{it.label}</span>
				</button>
			{/each}
		</div>
	</div>

	<!-- Budget & pace segmented controls -->
	<div class="field-row">
		<div class="field-group">
			<span class="field-label">Budget</span>
			<div class="seg" role="group" aria-label="Budget level">
				{#each [['shoestring', 'Budget'], ['moderate', 'Moderate'], ['luxury', 'Luxury']] as [key, label]}
					<button
						type="button"
						class="seg-btn {budget_level === key ? 'seg-active' : ''}"
						on:click={() => (budget_level = key)}>{label}</button
					>
				{/each}
			</div>
		</div>
		<div class="field-group">
			<span class="field-label">Pace</span>
			<div class="seg" role="group" aria-label="Trip pace">
				{#each [['relaxed', 'Relaxed'], ['balanced', 'Balanced'], ['packed', 'Packed']] as [key, label]}
					<button
						type="button"
						class="seg-btn {pace === key ? 'seg-active' : ''}"
						on:click={() => (pace = key)}>{label}</button
					>
				{/each}
			</div>
		</div>
	</div>

	<!-- Advanced -->
	<details class="field-collapsible">
		<summary class="field-collapsible-trigger">Advanced options</summary>

		<div class="field-row-advanced">
			<div class="field-group">
				<label class="field-label" for="trav">Travelers</label>
				<input
					id="trav"
					class="field-input"
					type="number"
					min="1"
					max="12"
					bind:value={travelers_count}
				/>
			</div>

			<div class="field-group field-group-wide">
				<span class="field-label">Preferred transport</span>
				<div
					class="chips-row"
					role="group"
					aria-label="Preferred transport methods"
				>
					{#each TRANSPORT as t}
						<button
							type="button"
							class="chip {preferred_transport.includes(t.key) ? 'chip-selected' : ''}"
							aria-pressed={preferred_transport.includes(t.key)}
							on:click={() => toggleTransport(t.key)}
						>
							<!-- SVG paths are hardcoded and safe from XSS -->
							<!-- svelte-ignore svelte/no-at-html-tags -->
							<svg
								viewBox="0 0 14 14"
								class="icon-stroke"
								aria-hidden="true"
								width="16"
								height="16"
							>
								{@html t.svg}
							</svg>
							<span>{t.label}</span>
						</button>
					{/each}
				</div>
			</div>
		</div>

		<div class="field-row-advanced">
			<div class="field-group">
				<label class="field-label" for="home_ccy">Home currency</label>
				<select
					id="home_ccy"
					class="field-input"
					bind:value={home_currency}
				>
					<option value="" disabled selected hidden>Select</option>
					<option value="GBP">GBP</option>
					<option value="EUR">EUR</option>
					<option value="USD">USD</option>
					<option value="INR">INR</option>
					<option value="AUD">AUD</option>
					<option value="CAD">CAD</option>
					<option value="JPY">JPY</option>
					<option value="ZAR">ZAR</option>
					<!-- add more as needed -->
				</select>
			</div>
			<div class="field-group field-group-wide">
				<label class="field-label" for="mdb">Max daily budget <span class="field-optional">(optional)</span></label>
				<input
					id="mdb"
					class="field-input"
					type="number"
					min="0"
					step="1"
					bind:value={max_daily_budget}
					placeholder="Amount in selected currency"
				/>
			</div>
		</div>

		<!-- Hybrid Powerhouse: Arrival/Departure Cities -->
		{#if FeatureFlags.hybridUI}
			<div class="field-row-advanced">
				<div class="field-group">
					<label class="field-label" for="arrival_city">Arrival city <span class="field-optional">(optional)</span></label>
					<input
						id="arrival_city"
						class="field-input"
						type="text"
						bind:value={arrival_city}
						placeholder="e.g., London, Tokyo"
						autocomplete="off"
					/>
				</div>
				<div class="field-group">
					<label class="field-label" for="departure_city">Departure city <span class="field-optional">(optional)</span></label>
					<input
						id="departure_city"
						class="field-input"
						type="text"
						bind:value={departure_city}
						placeholder="e.g., Paris, Osaka"
						autocomplete="off"
					/>
				</div>
			</div>
			<p class="field-hint">Help optimize multi-city or linear travel patterns</p>
		{/if}
	</details>

	<div class="form-actions">
		<button type="submit" class="btn btn-primary">Plan My Adventure</button>
	</div>
</form>
