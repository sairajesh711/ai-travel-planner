<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { fade } from 'svelte/transition';
	import DailyPlan from '$lib/components/itinerary/DailyPlan.svelte';
	import ViewToggle from '$lib/components/ViewToggle.svelte';
	import MapView from '$lib/components/MapView.svelte';
	import DisclaimerBanner from '$lib/components/DisclaimerBanner.svelte';
	import TripArchitectureDisplay from '$lib/components/TripArchitectureDisplay.svelte';
	import TripOverview from '$lib/components/TripOverview.svelte';
	import ShareButton from '$lib/components/ShareButton.svelte';
	import SharedItineraryBanner from '$lib/components/SharedItineraryBanner.svelte';
	import { ui, itinerary } from '$lib/stores';
	import type { ItineraryResponse } from '$lib/types';

	let currentItinerary: ItineraryResponse | null = null;
	let selectedDayPlan: any = null;
	let dayComponents: DailyPlan[] = [];
	let lastMode = $ui.mode;
	let showDisclaimer = true;
	let focusMode = false;

	// Shared itinerary state
	let isSharedItinerary = false;
	let shareMetadata: { created_at: string; expires_at: string } | null = null;

	// Subscribe to store changes
	$: currentItinerary = $itinerary;
	$: if (currentItinerary) {
		selectedDayPlan = currentItinerary.daily_plan.find((d) => d.day_index === $ui.selectedDay);
		checkDisclaimerDismissal();
	}

	// Handle mode changes and cross-view synchronization
	$: if ($ui.mode !== lastMode) {
		handleModeChange($ui.mode, lastMode);
		lastMode = $ui.mode;
	}

	async function handleModeChange(newMode: string, oldMode: string) {
		if (newMode === 'timeline' && oldMode === 'map') {
			// Switching from map to timeline - scroll to selected day
			await tick();
			scrollToSelectedDay();
		}
	}

	function scrollToSelectedDay() {
		const dayComponent = dayComponents.find(
			(_, i) => currentItinerary?.daily_plan[i]?.day_index === $ui.selectedDay
		);
		if (dayComponent && dayComponent.scrollIntoView) {
			dayComponent.scrollIntoView();
		}
	}

	// Generate a simple hash for the current itinerary to track dismissal per-itinerary
	function generateItineraryHash(itinerary: ItineraryResponse): string {
		const content = `${itinerary.destination}-${itinerary.start_date}-${itinerary.total_days}`;
		let hash = 0;
		for (let i = 0; i < content.length; i++) {
			const char = content.charCodeAt(i);
			hash = ((hash << 5) - hash) + char;
			hash = hash & hash; // Convert to 32bit integer
		}
		return Math.abs(hash).toString(36);
	}

	function checkDisclaimerDismissal() {
		if (typeof localStorage === 'undefined' || !currentItinerary) return;
		
		const itineraryHash = generateItineraryHash(currentItinerary);
		const dismissalKey = `disclaimer-dismissed-${itineraryHash}`;
		const isDismissed = localStorage.getItem(dismissalKey) === 'true';
		showDisclaimer = !isDismissed;
	}

	function handleDisclaimerDismiss() {
		if (typeof localStorage === 'undefined' || !currentItinerary) return;
		
		const itineraryHash = generateItineraryHash(currentItinerary);
		const dismissalKey = `disclaimer-dismissed-${itineraryHash}`;
		localStorage.setItem(dismissalKey, 'true');
		showDisclaimer = false;
	}

	onMount(() => {
		// Set default selected day to 1 if not set
		if ($ui.selectedDay < 1) {
			ui.update((state) => ({ ...state, selectedDay: 1 }));
		}

		// Check if this was accessed via a shared link
		// The share metadata would have been set in the URL parameter detection on the main page
		checkForShareMetadata();

		// No redirect check needed - let the template handle loading states
		// The {#if currentItinerary} / {:else} blocks will show appropriate content
	});

	function checkForShareMetadata() {
		// Check if there's share metadata in sessionStorage from the main page redirect
		const shareData = sessionStorage.getItem('temp-share-metadata');
		if (shareData) {
			try {
				const data = JSON.parse(shareData);
				isSharedItinerary = true;
				shareMetadata = data;
				// Clean up temporary data
				sessionStorage.removeItem('temp-share-metadata');
			} catch (error) {
				console.error('Failed to parse share metadata:', error);
			}
		}
	}

	function handleBackHome() {
		// Clear the itinerary and go back home
		itinerary.set(null);
		ui.update((state) => ({ ...state, selectedDay: 1, mode: 'timeline' }));
		goto('/');
	}
</script>

<svelte:head>
	<title>{currentItinerary?.destination || 'Itinerary'} - Atlas Draft</title>
</svelte:head>

{#if currentItinerary}
	<div class="min-h-screen bg-gradient-to-br from-slate-50 to-stone-100">
		<!-- Header -->
		<header class="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-20">
			<div class="container-pro py-4">
				<div class="flex items-center justify-between">
					<button
						on:click={handleBackHome}
						class="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none" class="rotate-180">
							<path
								d="M6 12l4-4-4-4"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span class="text-sm font-medium">New Trip</span>
					</button>

					<div class="text-center">
						<h1 class="font-heading text-2xl sm:text-3xl font-semibold tracking-tight">
							{currentItinerary.destination}
						</h1>
						<p class="text-sm text-slate-600 mt-1">
							{currentItinerary.total_days} day{currentItinerary.total_days !== 1 ? 's' : ''} •
							{currentItinerary.travelers_count || 1} traveler{(currentItinerary.travelers_count ||
								1) !== 1
								? 's'
								: ''}
						</p>
						<!-- Trip Architecture Display -->
						<TripArchitectureDisplay architecture={currentItinerary.trip_architecture} />
					</div>

					{#if !isSharedItinerary}
						<ShareButton
							itinerary={currentItinerary}
							on:share-created={(e) => console.log('Share created:', e.detail)}
							on:share-error={(e) => console.error('Share error:', e.detail)}
						/>
					{:else}
						<div class="w-20"></div>
						<!-- Spacer for shared itineraries -->
					{/if}
				</div>
			</div>
		</header>

		<!-- Main Content -->
		<main class="container-pro py-6">
			<div in:fade={{ duration: 300 }}>
				<!-- Shared Itinerary Banner -->
				{#if isSharedItinerary && shareMetadata}
					<SharedItineraryBanner metadata={shareMetadata} />
				{/if}

				<!-- Disclaimer Banner -->
				<DisclaimerBanner
					bind:visible={showDisclaimer}
					on:dismiss={handleDisclaimerDismiss}
				/>

				<!-- View & Focus Controls -->
				<div class="controls-section">
					<div class="view-controls">
						<ViewToggle />
						<div class="focus-toggle">
							<label class="focus-label">
								<input
									type="checkbox"
									bind:checked={focusMode}
									class="focus-input"
								/>
								<span class="focus-text">Focus</span>
								<span class="focus-subtitle">Hide details</span>
							</label>
						</div>
					</div>
				</div>

				<!-- Trip Overview -->
				<TripOverview itinerary={currentItinerary} />

				<div id="main-content" role="tabpanel" aria-labelledby="view-toggle" class:focus-mode={focusMode}>
					{#if $ui.mode === 'timeline'}
						<!-- Timeline View -->
						<div class="space-y-8" in:fade={{ duration: 200 }}>
							{#each currentItinerary.daily_plan as day, i (day.day_index)}
								<DailyPlan bind:this={dayComponents[i]} {day} {focusMode} totalDays={currentItinerary.daily_plan.length} />
							{/each}
						</div>
					{:else}
						<!-- Map View -->
						{#if selectedDayPlan}
							<div
								class="bg-white rounded-2xl border border-slate-200 overflow-hidden"
								in:fade={{ duration: 200 }}
							>
								<MapView dayPlan={selectedDayPlan} totalDays={currentItinerary.total_days} />
							</div>
						{:else}
							<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center">
								<div class="text-slate-500">
									<svg
										class="w-12 h-12 mx-auto mb-4 opacity-50"
										fill="none"
										stroke="currentColor"
										viewBox="0 0 24 24"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="1.5"
											d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m-6 3l6-3"
										/>
									</svg>
									<p class="font-medium">No activities with locations found for this day</p>
									<p class="text-sm mt-1">Switch to timeline view to see all activities</p>
								</div>
							</div>
						{/if}
					{/if}
				</div>

				<!-- Logistics Footer -->
				{#if currentItinerary.logistics && (currentItinerary.logistics.transit_tips?.length || currentItinerary.logistics.safety_etiquette?.length)}
					<footer class="mt-12 p-6 card">
						<h3 class="font-heading text-lg font-semibold mb-3">Travel Tips</h3>

						{#if currentItinerary.logistics.transit_tips?.length}
							<div class="mb-4">
								<h4 class="font-medium text-sm text-slate-700 mb-2">Getting Around</h4>
								<ul class="space-y-1">
									{#each currentItinerary.logistics.transit_tips as tip}
										<li class="text-sm text-slate-600">• {tip}</li>
									{/each}
								</ul>
							</div>
						{/if}

						{#if currentItinerary.logistics.safety_etiquette?.length}
							<div>
								<h4 class="font-medium text-sm text-slate-700 mb-2">Local Tips</h4>
								<ul class="space-y-1">
									{#each currentItinerary.logistics.safety_etiquette as tip}
										<li class="text-sm text-slate-600">• {tip}</li>
									{/each}
								</ul>
							</div>
						{/if}
					</footer>
				{/if}
			</div>
		</main>
	</div>
{:else}
	<!-- Loading state -->
	<div class="min-h-screen flex items-center justify-center">
		<div class="text-center">
			<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900 mx-auto"></div>
			<p class="mt-4 text-slate-600">Loading your itinerary...</p>
		</div>
	</div>
{/if}

<style>
	/* Journal-like background texture */
	.min-h-screen {
		background-image:
			radial-gradient(circle at 20% 30%, rgba(15, 23, 42, 0.01) 1px, transparent 1px),
			radial-gradient(circle at 80% 70%, rgba(15, 23, 42, 0.01) 1px, transparent 1px);
		background-size:
			24px 24px,
			32px 32px;
	}

	/* Enhanced readability with subtle paper texture */
	main {
		background: rgba(255, 255, 255, 0.4);
		backdrop-filter: blur(1px);
		border-radius: 24px 24px 0 0;
		margin-top: 8px;
	}

	/* Controls Section */
	.controls-section {
		margin-bottom: var(--space-6);
	}

	.view-controls {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		flex-wrap: wrap;
	}

	.focus-toggle {
		background: rgba(255, 255, 255, 0.9);
		backdrop-filter: blur(8px);
		border: 1.5px solid rgba(15, 23, 42, 0.12);
		border-radius: 16px;
		padding: 4px 12px;
		box-shadow:
			0 2px 8px rgba(15, 23, 42, 0.06),
			inset 0 1px 0 rgba(255, 255, 255, 0.8);
	}

	.focus-label {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		cursor: pointer;
		font-family: inherit;
		font-size: 0.875rem;
		color: #64748b;
		font-weight: 500;
		padding: 6px 4px;
		user-select: none;
	}

	.focus-input {
		width: 16px;
		height: 16px;
		border: 2px solid #64748b;
		border-radius: 4px;
		background: transparent;
		cursor: pointer;
		position: relative;
		appearance: none;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.focus-input:checked {
		background: #0f172a;
		border-color: #0f172a;
	}

	.focus-input:checked::after {
		content: '';
		position: absolute;
		top: 1px;
		left: 4px;
		width: 3px;
		height: 6px;
		border: solid white;
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
	}

	.focus-text {
		font-weight: 600;
		color: #334155;
	}

	.focus-input:checked ~ .focus-text {
		color: #0f172a;
	}

	.focus-subtitle {
		font-size: 0.75rem;
		color: #94a3b8;
		font-weight: 400;
	}

	/* Focus mode styles - placeholder for future enhancements */

	/* Smooth transitions for view changes */
	#main-content {
		min-height: 400px;
	}

	/* Enhanced contrast for better readability */
	@media (prefers-contrast: high) {
		.min-h-screen {
			background: white;
		}

		main {
			background: white;
			box-shadow: 0 0 0 2px #0f172a;
		}
	}

	/* Respect reduced motion preferences */
	@media (prefers-reduced-motion: reduce) {
		main {
			backdrop-filter: none;
		}
	}
</style>
