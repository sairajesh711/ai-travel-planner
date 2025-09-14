<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { slide } from 'svelte/transition';
	import type { ItineraryRequest, BudgetLevel, Pace, Transport } from '$lib/types';
	import { sanitizeUserInput } from '$lib/utils/security';
	import { FeatureFlags } from '$lib/utils/feature-flags';

	const dispatch = createEventDispatcher();

	// External two-way bindings
	export let destination = '';
	export let start_date = '';
	export let end_date = '';
	export let duration_days: number | null = null;

	// Form extras
	export let interests: string[] = [];
	export let budget_level: BudgetLevel = 'comfortable';
	export let pace: Pace = 'balanced';
	export let travelers_count = 1;
	export let preferred_transport: Transport[] = ['walk', 'public_transit'];
	export let max_daily_budget: number | null = null;
	export let home_currency = '';
	export let show_budget_details = false;
	export let arrival_city = '';
	export let departure_city = '';

	// Additional state
	let preferHomeBase = false;
	let showAdvanced = false;
	let food_preferences: string[] = [];
	let accommodation_type = '';

	// Progressive reveal - SIMPLE logic
	$: showDates = destination.trim().length >= 3;
	$: showTravelers = showDates && start_date && (end_date || duration_days);
	$: showInterests = showTravelers;
	$: showBudget = interests.length > 0;
	
	// Clean contextual feedback - only for duration and interests
	$: durationFeedback = getDurationFeedback(start_date, end_date, duration_days, destination);
	$: interestsFeedback = interests.length > 0 ? `${interests.length} interest${interests.length === 1 ? '' : 's'} selected` : '';
	
	function getDurationFeedback(startDate: string, endDate: string, days: number | null, dest: string): string {
		if (!startDate) return '';
		
		let totalDays = 0;
		if (endDate) {
			const start = new Date(startDate);
			const end = new Date(endDate);
			totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
		} else if (days && days > 0) {
			totalDays = days;
		}
		
		if (totalDays === 0) return '';
		
		// Include destination context in duration feedback
		if (dest.length >= 3) {
			if (totalDays <= 2) return `${totalDays} day${totalDays === 1 ? '' : 's'} in ${dest} - perfect for highlights`;
			if (totalDays <= 4) return `${totalDays} days in ${dest} - great for exploring`;
			if (totalDays <= 7) return `${totalDays} days in ${dest} - excellent timeframe`;
			return `${totalDays} days in ${dest} - comprehensive exploration`;
		}
		
		return `${totalDays} day${totalDays === 1 ? '' : 's'} planned`;
	}

	// Interest options with clean SVG icons
	const INTERESTS = [
		{ key: 'food', label: 'Food', svg: '<path d="M6 3v10m4-10v10M3 7h10" stroke-width="1.5"/>' },
		{ key: 'history', label: 'History', svg: '<path d="M3 5h10v8H3z M5 7h6" stroke-width="1.5"/>' },
		{ key: 'art', label: 'Art', svg: '<path d="M3 11c3-6 7-6 10 0M5 8h2" stroke-width="1.5"/>' },
		{ key: 'museum', label: 'Museum', svg: '<path d="M3 6l5-3 5 3v5H3z" stroke-width="1.5"/>' },
		{ key: 'nightlife', label: 'Nightlife', svg: '<path d="M4 11l6-6 2 2-6 6z" stroke-width="1.5"/>' },
		{ key: 'music', label: 'Music', svg: '<path d="M6 5v6a2 2 0 11-2-2" stroke-width="1.5"/>' },
		{ key: 'coffee', label: 'Coffee', svg: '<path d="M4 9h7a2 2 0 100-4H4v4z" stroke-width="1.5"/>' },
		{ key: 'nature', label: 'Nature', svg: '<path d="M8 3v8M5 7h6" stroke-width="1.5"/>' },
		{ key: 'hike', label: 'Hike', svg: '<path d="M5 11l3-6 3 6" stroke-width="1.5"/>' },
		{ key: 'beach', label: 'Beach', svg: '<path d="M3 11h10M5 9c2-3 5-3 7 0" stroke-width="1.5"/>' },
		{ key: 'shopping', label: 'Shopping', svg: '<path d="M4 6h8l-1 6H5z M6 6V5a2 2 0 114 0v1" stroke-width="1.5"/>' },
		{ key: 'bar', label: 'Bar', svg: '<path d="M4 5h8l-3 3v3" stroke-width="1.5"/>' }
	];

	function handleDestinationInput() {
		dispatch('destinationChange', destination);
	}

	function toggleInterest(key: string) {
		if (interests.includes(key)) {
			interests = interests.filter(i => i !== key);
		} else {
			interests = [...interests, key];
		}
	}

	function submit() {
		const sanitizedDestination = sanitizeUserInput(destination, 100);
		if (!sanitizedDestination.trim()) {
			alert('Please enter a destination to continue.');
			return;
		}

		if (!start_date) {
			alert('Please select a start date.');
			return;
		}

		const validTravelers = Math.max(1, Math.min(12, Number(travelers_count) || 1));
		const validDuration = duration_days ? Math.max(1, Math.min(30, Number(duration_days))) : 5;

		const payload: Partial<ItineraryRequest> = {
			destination: sanitizedDestination,
			start_date,
			interests: interests.map((interest) => sanitizeUserInput(interest, 50)).filter(Boolean),
			travelers_count: validTravelers,
			budget_level,
			pace,
			language: 'en',
			preferred_transport
		};

		if (end_date) {
			payload.end_date = end_date;
		} else {
			payload.duration_days = validDuration;
		}
		
		// Add advanced options if provided
		if (home_currency) payload.home_currency = home_currency;
		if (max_daily_budget) payload.max_daily_budget = max_daily_budget;
		if (show_budget_details) payload.show_budget_details = show_budget_details;
		if (arrival_city) payload.arrival_city = arrival_city;
		if (departure_city) payload.departure_city = departure_city;
		
		// Handle home base preference by setting pattern
		if (preferHomeBase) {
			payload.preferred_pattern = 'single_base';
		}

		dispatch('submit', payload);
	}
</script>

<div class="simple-form">
	<!-- Header -->
	<div class="form-header">
		<h1 class="brand-title">WanderCraft</h1>
		<p class="brand-tagline">AI-powered travel planning</p>
	</div>

	<!-- Step 1: Destination -->
	<div class="form-card">
		<h3>Where are you going?</h3>
		<input
			type="text"
			placeholder="e.g., Paris, Tokyo, New York"
			bind:value={destination}
			on:input={handleDestinationInput}
			class="form-input"
		/>
		
	</div>

	<!-- Step 2: Dates -->
	{#if showDates}
		<div class="form-card" transition:slide={{ duration: 300 }}>
			<h3>When are you traveling?</h3>
			<div class="date-inputs">
				<div class="input-group">
					<label>Start date</label>
					<input type="date" bind:value={start_date} class="form-input" />
				</div>
				<div class="input-group">
					<label>End date (optional)</label>
					<input type="date" bind:value={end_date} min={start_date} class="form-input" />
				</div>
			</div>
			
			{#if start_date && !end_date}
				<div class="duration-option" transition:slide={{ duration: 200 }}>
					<label>Or specify trip length:</label>
					<div class="duration-input">
						<input type="number" min="1" max="30" placeholder="5" bind:value={duration_days} class="form-input" />
						<span>days</span>
					</div>
				</div>
			{/if}
			
			<!-- Home Base Toggle - Near dates -->
			{#if start_date}
				<div class="home-base-toggle" transition:slide={{ duration: 300 }}>
					<label class="toggle-container">
						<input type="checkbox" bind:checked={preferHomeBase} class="toggle-input" />
						<span class="toggle-slider"></span>
						<span class="toggle-text">Prefer home base travel style</span>
					</label>
					<p class="toggle-hint">Stay in fewer places, explore more deeply</p>
				</div>
			{/if}
			
			<!-- Duration feedback -->
			{#if durationFeedback}
				<div class="feedback" transition:slide={{ duration: 300 }}>
					<span class="feedback-text">{durationFeedback}</span>
				</div>
			{/if}
		</div>
	{/if}

	<!-- Step 3: Travelers -->
	{#if showTravelers}
		<div class="form-card" transition:slide={{ duration: 300 }}>
			<h3>How many travelers?</h3>
			<input type="number" min="1" max="12" bind:value={travelers_count} class="form-input" />
		</div>
	{/if}

	<!-- Step 4: Interests -->
	{#if showInterests}
		<div class="form-card" transition:slide={{ duration: 300 }}>
			<h3>What interests you?</h3>
			<div class="interests-grid">
				{#each INTERESTS as interest}
					<button
						type="button"
						class="interest-chip"
						class:selected={interests.includes(interest.key)}
						on:click={() => toggleInterest(interest.key)}
					>
						<svg viewBox="0 0 14 14" class="interest-icon" aria-hidden="true" width="16" height="16">
							{@html interest.svg}
						</svg>
						<span>{interest.label}</span>
					</button>
				{/each}
			</div>
			
			<!-- Interests feedback -->
			{#if interestsFeedback}
				<div class="feedback" transition:slide={{ duration: 300 }}>
					<span class="feedback-text">{interestsFeedback}</span>
				</div>
			{/if}
		</div>
	{/if}

	<!-- Step 5: Budget & Submit -->
	{#if showBudget}
		<div class="form-card" transition:slide={{ duration: 300 }}>
			<h3>Budget & Pace</h3>
			<div class="budget-pace">
				<div class="input-group">
					<label>Budget style</label>
					<div class="options">
						{#each [['shoestring', 'Budget'], ['moderate', 'Moderate'], ['comfortable', 'Comfortable'], ['luxury', 'Luxury']] as [key, label]}
							<button
								type="button"
								class="option-btn"
								class:active={budget_level === key}
								on:click={() => (budget_level = key)}
							>
								{label}
							</button>
						{/each}
					</div>
				</div>
				
				<div class="input-group">
					<label>Pace</label>
					<div class="options">
						{#each [['relaxed', 'Relaxed'], ['balanced', 'Balanced'], ['packed', 'Packed']] as [key, label]}
							<button
								type="button"
								class="option-btn"
								class:active={pace === key}
								on:click={() => (pace = key)}
							>
								{label}
							</button>
						{/each}
					</div>
				</div>
			</div>

			<!-- Advanced Options Toggle - Before Submit -->
			<button
				type="button"
				class="advanced-toggle"
				on:click={() => showAdvanced = !showAdvanced}
			>
				{showAdvanced ? '− Hide' : '+ Show'} Advanced Options
			</button>
			
			{#if showAdvanced}
				<div class="advanced-section" transition:slide={{ duration: 300 }}>
					<div class="advanced-card">
						<h4>Preferred Transport</h4>
						<div class="transport-chips">
							{#each [['walk', 'Walk 🚶'], ['public_transit', 'Public Transit 🚌'], ['train', 'Train 🚄'], ['car', 'Car 🚗'], ['bike', 'Bike 🚴'], ['rideshare', 'Rideshare 🚗']] as [key, label]}
								<button
									type="button"
									class="transport-chip"
									class:selected={preferred_transport.includes(key)}
									on:click={() => {
										if (preferred_transport.includes(key)) {
											preferred_transport = preferred_transport.filter(t => t !== key);
										} else {
											preferred_transport = [...preferred_transport, key];
										}
									}}
								>
									{label}
								</button>
							{/each}
						</div>
					</div>
					
					<div class="advanced-card">
						<h4>Budget Details</h4>
						<div class="advanced-row">
							<div class="field-group">
								<label>Home Currency</label>
								<select bind:value={home_currency} class="form-input">
									<option value="">Select currency</option>
									<option value="USD">USD ($)</option>
									<option value="EUR">EUR (€)</option>
									<option value="GBP">GBP (£)</option>
									<option value="JPY">JPY (¥)</option>
									<option value="AUD">AUD ($)</option>
									<option value="CAD">CAD ($)</option>
								</select>
							</div>
							
							<div class="field-group">
								<label>Max Daily Budget</label>
								<input
									type="number"
									min="0"
									bind:value={max_daily_budget}
									placeholder="Optional"
									class="form-input"
								/>
							</div>
						</div>
						
						<!-- Budget details opt-in -->
						<div class="checkbox-wrapper">
							<label class="checkbox-label">
								<input
									type="checkbox"
									bind:checked={show_budget_details}
									class="checkbox-input"
								/>
								<span class="checkmark"></span>
								Include detailed budget breakdowns in itinerary
								<span class="hint-text">Show daily spending estimates and cost analysis</span>
							</label>
						</div>
					</div>
					
					<div class="advanced-card">
						<h4>Travel Routes</h4>
						<div class="advanced-row">
							<div class="field-group">
								<label>Arrival City</label>
								<input
									type="text"
									bind:value={arrival_city}
									placeholder="Where you're flying into"
									class="form-input"
								/>
							</div>
							
							<div class="field-group">
								<label>Departure City</label>
								<input
									type="text"
									bind:value={departure_city}
									placeholder="Where you're flying out"
									class="form-input"
								/>
							</div>
						</div>
					</div>
				</div>
			{/if}
			
			<button
				type="button"
				class="submit-btn"
				on:click={submit}
				disabled={!destination || !start_date || interests.length === 0}
			>
				Create My Itinerary
			</button>
		</div>
	{/if}
</div>

<style>
	.simple-form {
		max-width: 700px;
		margin: 0 auto;
		padding: var(--space-10) var(--space-8);
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		position: relative;
	}

	/* Header */
	.form-header {
		text-align: left;
		margin-bottom: var(--space-12);
		padding: var(--space-8) 0;
		position: relative;
		border-bottom: 1px solid rgba(28, 25, 23, 0.08);
	}
	
	.form-header::after {
		content: '';
		position: absolute;
		bottom: -1px;
		left: 0;
		width: 60px;
		height: 2px;
		background: linear-gradient(90deg, var(--accent), rgba(194, 65, 12, 0.3));
		border-radius: 1px;
	}

	.brand-title {
		font-family: var(--font-heading);
		font-size: clamp(3rem, 7vw, 5rem);
		font-weight: 800;
		background: linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 50%, #1a1a1a 100%);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		margin: 0 0 var(--space-2) 0;
		letter-spacing: -0.04em;
		position: relative;
		text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
	}

	.brand-tagline {
		font-family: var(--font-body);
		font-size: var(--text-base);
		font-weight: 500;
		color: rgba(194, 65, 12, 0.8);
		margin: 0 0 var(--space-10) 0;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		position: relative;
		padding-left: var(--space-3);
	}
	
	.brand-tagline::before {
		content: '';
		position: absolute;
		left: 0;
		top: 50%;
		transform: translateY(-50%);
		width: var(--space-2);
		height: 2px;
		background: linear-gradient(90deg, var(--accent), rgba(194, 65, 12, 0.3));
		border-radius: 1px;
	}


	/* Cards */
	.form-card {
		background: rgba(255, 255, 255, 0.95);
		border: 1px solid rgba(28, 25, 23, 0.06);
		border-radius: var(--space-6);
		padding: var(--space-8);
		box-shadow: 
			0 1px 3px rgba(28, 25, 23, 0.04),
			0 8px 24px rgba(28, 25, 23, 0.06);
		transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		position: relative;
		backdrop-filter: blur(20px);
	}
	
	.form-card:hover {
		transform: translateY(-2px);
		box-shadow: 
			0 4px 8px rgba(28, 25, 23, 0.08),
			0 16px 32px rgba(28, 25, 23, 0.12);
		border-color: rgba(194, 65, 12, 0.1);
	}

	.form-card h3 {
		font-family: var(--font-heading);
		font-size: var(--text-2xl);
		font-weight: 700;
		color: var(--ink);
		margin: 0 0 var(--space-6) 0;
		letter-spacing: -0.035em;
		line-height: var(--leading-tight);
		position: relative;
	}

	/* Inputs */
	.form-input {
		width: 100%;
		padding: var(--space-3) var(--space-4);
		font-size: var(--text-base);
		background: rgba(255, 255, 255, 0.8);
		border: 2px solid rgba(194, 65, 12, 0.15);
		border-radius: var(--r-lg);
		transition: all 0.15s ease-out;
		font-family: var(--font-body);
		color: var(--ink);
		line-height: var(--leading-normal);
	}

	.form-input:focus {
		outline: none;
		border-color: var(--accent);
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0 0 3px rgba(194, 65, 12, 0.1);
		transform: translateY(-1px);
	}

	/* Date inputs */
	.date-inputs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.input-group {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.input-group label {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--ink);
		line-height: var(--leading-normal);
	}

	/* Duration option */
	.duration-option {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid rgba(194, 65, 12, 0.1);
	}

	.duration-input {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}

	.duration-input input {
		width: 80px;
		text-align: center;
	}

	/* Interests */
	.interests-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: 0.75rem;
	}

	.interest-chip {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem;
		background: rgba(255, 255, 255, 0.7);
		border: 1px solid rgba(28, 25, 23, 0.15);
		border-radius: 12px;
		cursor: pointer;
		transition: all 0.15s ease;
		font-size: 0.875rem;
	}

	.interest-chip:hover {
		background: rgba(255, 255, 255, 0.9);
		border-color: #C2410C;
	}

	.interest-chip.selected {
		background: #FED7AA;
		border-color: #C2410C;
		color: #C2410C;
	}

	.interest-icon {
		stroke: currentColor;
		fill: none;
		stroke-width: 1.5;
		flex-shrink: 0;
	}

	/* Budget & Pace */
	.budget-pace {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.5rem;
		margin-bottom: 2rem;
	}

	.options {
		display: flex;
		background: rgba(255, 255, 255, 0.6);
		border: 1px solid rgba(28, 25, 23, 0.15);
		border-radius: 12px;
		overflow: hidden;
	}

	.option-btn {
		flex: 1;
		padding: 0.5rem 0.75rem;
		background: transparent;
		border: none;
		cursor: pointer;
		transition: all 0.15s ease;
		font-size: 0.875rem;
		font-weight: 500;
		color: #78716C;
	}

	.option-btn.active {
		background: #C2410C;
		color: white;
	}

	/* Submit */
	.submit-btn {
		width: 100%;
		padding: var(--space-4) var(--space-6);
		font-family: var(--font-body);
		font-size: var(--text-base);
		font-weight: 600;
		background: var(--accent);
		color: white;
		border: none;
		border-radius: var(--r-lg);
		cursor: pointer;
		transition: all 0.15s ease-out;
		box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
		position: relative;
		letter-spacing: 0.025em;
		line-height: var(--leading-normal);
	}

	.submit-btn:hover:not(:disabled) {
		background: #B91C1C;
		transform: translateY(-1px);
		box-shadow: var(--shadow-lg, 0 8px 20px rgba(0, 0, 0, 0.15));
	}

	.submit-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
		transform: none;
	}

	/* Clean Contextual Feedback */
	.feedback {
		margin-top: var(--space-3);
		padding: var(--space-2) var(--space-3);
		background: var(--accent-wash);
		border: 1px solid rgba(194, 65, 12, 0.15);
		border-radius: var(--r-md);
		font-family: var(--font-handwriting);
		font-size: var(--text-sm);
		color: var(--accent-muted);
		line-height: var(--leading-relaxed);
		font-style: italic;
	}

	.feedback-text {
		font-weight: 500;
		font-family: var(--font-handwriting);
	}

	/* Home Base Toggle */
	.home-base-toggle {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid rgba(194, 65, 12, 0.1);
	}

	.toggle-container {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		cursor: pointer;
		font-size: 0.875rem;
		font-weight: 500;
	}

	.toggle-input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.toggle-slider {
		width: 40px;
		height: 20px;
		background: rgba(28, 25, 23, 0.2);
		border-radius: var(--r-full, 9999px);
		position: relative;
		transition: all var(--duration-fast, 0.15s) var(--ease-out, ease-out);
	}

	.toggle-slider::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 16px;
		height: 16px;
		background: white;
		border-radius: 50%;
		transition: transform 0.2s ease;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
	}

	.toggle-input:checked + .toggle-slider {
		background: var(--accent, #C2410C);
	}

	.toggle-input:checked + .toggle-slider::after {
		transform: translateX(20px);
	}

	.toggle-hint {
		font-size: var(--text-xs, 0.75rem);
		color: var(--muted, #78716C);
		margin-top: var(--space-2, 0.5rem);
		margin-left: 2.25rem;
		font-style: italic;
		opacity: 0.7;
	}

	/* Advanced Options */
	.advanced-toggle {
		width: 100%;
		margin-top: 1rem;
		padding: 0.75rem 1rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: #C2410C;
		background: transparent;
		border: 1px solid rgba(194, 65, 12, 0.2);
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.advanced-toggle:hover {
		background: rgba(194, 65, 12, 0.05);
		border-color: rgba(194, 65, 12, 0.3);
	}

	.advanced-section {
		margin-top: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.advanced-card {
		background: rgba(255, 255, 255, 0.8);
		border: 1px solid rgba(194, 65, 12, 0.1);
		border-radius: 16px;
		padding: 1.5rem;
		box-shadow: 0 4px 12px rgba(194, 65, 12, 0.05);
	}

	.advanced-card h4 {
		font-family: var(--font-heading);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--ink);
		margin: 0 0 var(--space-4) 0;
		letter-spacing: -0.025em;
	}

	.advanced-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.advanced-row:last-child {
		margin-bottom: 0;
	}

	.transport-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}

	.transport-chip {
		padding: 0.5rem 0.75rem;
		font-size: 0.75rem;
		background: rgba(255, 255, 255, 0.7);
		border: 1px solid rgba(28, 25, 23, 0.15);
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.transport-chip:hover {
		background: rgba(255, 255, 255, 0.9);
		border-color: #C2410C;
	}

	.transport-chip.selected {
		background: #FED7AA;
		border-color: #C2410C;
		color: #C2410C;
	}

	/* Mobile */
	@media (max-width: 640px) {
		.date-inputs,
		.budget-pace,
		.advanced-row {
			grid-template-columns: 1fr;
		}

		.simple-form {
			padding: 1rem;
		}
		
		.toggle-hint {
			margin-left: 0;
			text-align: center;
		}
		
		.transport-chips {
			justify-content: center;
		}
	}
	
	/* Checkbox styling */
	.checkbox-wrapper {
		margin-top: 1rem;
		padding-top: 0.75rem;
		border-top: 1px solid rgba(28, 25, 23, 0.1);
	}
	
	.checkbox-label {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		cursor: pointer;
		font-size: 0.875rem;
		line-height: 1.4;
	}
	
	.checkbox-input {
		opacity: 0;
		position: absolute;
		pointer-events: none;
	}
	
	.checkmark {
		width: 18px;
		height: 18px;
		border: 2px solid rgba(28, 25, 23, 0.3);
		border-radius: 4px;
		background: white;
		flex-shrink: 0;
		margin-top: 1px;
		position: relative;
		transition: all 0.2s ease;
	}
	
	.checkbox-input:checked + .checkmark {
		background: #059669;
		border-color: #059669;
	}
	
	.checkbox-input:checked + .checkmark::after {
		content: '✓';
		position: absolute;
		top: -1px;
		left: 2px;
		color: white;
		font-size: 12px;
		font-weight: bold;
	}
	
	.checkbox-label:hover .checkmark {
		border-color: #059669;
	}
	
	.hint-text {
		display: block;
		color: #6b7280;
		font-size: 0.8rem;
		margin-top: 2px;
		font-style: italic;
	}
</style>