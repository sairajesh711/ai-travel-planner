<script lang="ts">
	import { createEventDispatcher, onDestroy } from 'svelte';
	import type { ItineraryRequest, ItineraryResponse } from '$lib/types';
	import type { StreamingState } from '$lib/api';
	import { StreamingOrchestrator } from '$lib/streaming/StreamingOrchestrator';
	import { itinerary } from '$lib/stores';
	
	// Components
	import LoadingOverlay from '../LoadingOverlay.svelte';
	import GenerationProgressBar from './GenerationProgressBar.svelte';
	import LoadingAnimation from '../LoadingAnimation.svelte';
	import SkeletonPreview from '../SkeletonPreview.svelte';
	import Anticipation from '../Anticipation.svelte';

	// Props
	export let request: ItineraryRequest;
	export let showStepper = true;
	export let showDebugInfo = false;
	export let overlayMode = false; // Enable overlay mode instead of inline display

	// Events
	const dispatch = createEventDispatcher<{
		complete: ItineraryResponse;
		error: { error: string; skeleton?: any };
		retry: void;
		stateChange: any; // Forward streaming state changes
		artworkSync: any; // Artwork synchronization events
	}>();

	// State
	let currentStream: StreamingState | null = null;
	let orchestrator: StreamingOrchestrator | null = null;
	let isGenerating = false;


	// Initialize orchestrator and start generation
	async function startGeneration() {
		if (isGenerating) {
			return;
		}
		
		if (!request) {
			console.error('❌ No request provided to StreamingContainer');
			return;
		}
		
		isGenerating = true;
		currentStream = null;

		orchestrator = new StreamingOrchestrator(
			{
				smoothing: true,
				sequenceValidation: true,
				progressTarget: 88,
				smoothingStep: 5,
				smoothingIntervalMs: 6000
			},
			{
				onStateChange: (state) => {
					currentStream = state;
					dispatch('stateChange', state);
				},
				onComplete: (result) => {
					itinerary.set(result);
					dispatch('complete', result);
					isGenerating = false;
				},
				onError: (error, skeleton) => {
					dispatch('error', { error, skeleton });
					isGenerating = false;
				}
			},
			// Progress hooks for artwork sync and overlay mode
			overlayMode ? {
				onProgressChange: (progress, stage) => {
				},
				onArtworkSync: (artworkState) => {
					dispatch('artworkSync', artworkState);
				}
			} : undefined
		);

		try {
			await orchestrator.generate(request);
		} catch (error) {
			console.error('StreamingContainer generation failed:', error);
			const errorMessage = error instanceof Error ? error.message : 'Generation failed';
			dispatch('error', { error: errorMessage });
			isGenerating = false;
		}
	}

	// Handle retry
	function handleRetry() {
		dispatch('retry');
		startGeneration();
	}

	// Handle early access (skeleton fallback)
	function handleEarlyAccess() {
		if (currentStream?.skeleton) {
			// Convert skeleton to minimal itinerary for display
			const skeletonItinerary = convertSkeletonToItinerary(currentStream.skeleton);
			itinerary.set(skeletonItinerary);
			dispatch('complete', skeletonItinerary);
		}
	}

	// Convert skeleton to basic itinerary structure
	function convertSkeletonToItinerary(skeleton: any): ItineraryResponse {
		
		// Extract architecture from either location
		const architecture = skeleton.trip_structure?.architecture || skeleton.architecture || {
			pattern: 'single_base',
			total_bases: 1,
			total_relocations: 0
		};
		
		// Extract timeline data
		const timeline = skeleton.trip_structure?.timeline || skeleton.timeline || [];
		// Extract unique bases from multiple possible locations
		const uniqueBases = skeleton.trip_structure?.unique_bases || 
		                   skeleton.unique_bases || 
		                   Array.from(new Set(timeline.map((day: any) => day.base_location).filter(Boolean)));
		
		const itinerary: ItineraryResponse = {
			destination: request.destination,
			start_date: request.start_date,
			end_date: request.end_date || calculateEndDate(),
			total_days: timeline.length || request.duration_days || 3,
			timezone: null,
			currency: 'USD',
			travelers_count: request.travelers_count || 1,
			interests: request.interests || [],
			daily_plan: timeline.map((day: any, index: number) => ({
				day_index: index,
				date: addDays(request.start_date, index),
				summary: `Day in ${day.base_location}`,
				activities: [],
				notes: day.is_travel_day ? [`Travel day to ${day.travel_to}`] : [`Based in ${day.base_location}`],
				weather: null,
				budget: null,
				base_location: day.base_location, // Set the base location for TripGlance
				is_travel_day: day.is_travel_day || false // Set travel day flag
			})),
			logistics: null,
			trip_architecture: architecture,
			unique_bases: uniqueBases, // Now properly typed
			meta: {
				schema_version: '2.0',
				generator: 'ai-skeleton-preview',
				generated_at_iso: new Date().toISOString()
			}
		};
		
		return itinerary;
	}

	function calculateEndDate(): string {
		const start = new Date(request.start_date);
		const duration = request.duration_days || 3;
		start.setDate(start.getDate() + duration);
		return start.toISOString().split('T')[0];
	}

	function addDays(dateStr: string, days: number): string {
		const date = new Date(dateStr);
		date.setDate(date.getDate() + days);
		return date.toISOString().split('T')[0];
	}

	// Cleanup
	onDestroy(() => {
		orchestrator?.destroy();
	});

	// Auto-start generation when component mounts
	startGeneration();
</script>

{#if overlayMode}
	<!-- Overlay Mode: Render LoadingOverlay component -->
	<LoadingOverlay 
		streamingState={currentStream}
		visible={isGenerating}
		destination={request.destination}
		days={request.duration_days}
		on:retry={() => dispatch('retry')}
		on:cancel={() => dispatch('retry')}
		on:useSkeleton={(e) => handleEarlyAccess()}
	/>
{:else}
	<!-- Legacy Mode: Inline streaming container -->
	<div class="streaming-container">
		{#if currentStream}
		<!-- Progress Header -->
		<div class="progress-section">
			<GenerationProgressBar streamingState={currentStream} {showStepper} />
		</div>

		<!-- Main Content -->
		<div class="content-section">
			{#if currentStream.stage === 'error'}
				<!-- Error State -->
				<div class="error-display">
					<div class="error-content">
						<div class="error-header">
							<span class="error-emoji">😅</span>
							<div>
								<h3 class="error-title">Creative hiccup!</h3>
								<p class="error-message">
									{currentStream.error || 'Something went wrong during generation.'}
								</p>
							</div>
						</div>
						
						<div class="error-actions">
							<button class="btn btn-primary" on:click={handleRetry}>
								🔄 Try Again
							</button>
							
							{#if currentStream.skeleton}
								<button class="btn btn-secondary" on:click={handleEarlyAccess}>
									📖 Use Draft Version
								</button>
							{/if}
						</div>
					</div>
				</div>

			{:else if currentStream.stage === 'complete'}
				<!-- Completion State -->
				<div class="completion-display">
					<div class="completion-header">
						<span class="completion-emoji">🎉</span>
						<div>
							<h3 class="completion-title">Your adventure is ready!</h3>
							<p class="completion-message">
								Complete with detailed activities, local secrets, and perfect timing.
							</p>
						</div>
					</div>
				</div>

			{:else if currentStream.stage === 'anticipation'}
				<!-- Anticipation State -->
				<Anticipation onComplete={() => {}} />

			{:else if currentStream.stage === 'skeleton_ready' && currentStream.skeleton}
				<!-- Skeleton Preview State -->
				<SkeletonPreview 
					skeleton={currentStream.skeleton} 
					quality={currentStream.quality || { score: 0.8, preview_mode: 'full', strengths: [], issues: [] }} 
				/>

			{:else}
				<!-- Default Loading State -->
				<div class="loading-display">
					<LoadingAnimation 
						visible={true} 
						backendState="running" 
						totalMs={180000}
					/>
				</div>
			{/if}
		</div>

		<!-- Debug Information -->
		{#if showDebugInfo}
			<details class="debug-info">
				<summary>Debug Information</summary>
				<pre class="debug-content">{JSON.stringify(currentStream, null, 2)}</pre>
			</details>
		{/if}
	{:else}
		<!-- Initial Loading -->
		<div class="initial-loading">
			<LoadingAnimation 
				visible={true} 
				backendState="queued" 
				totalMs={10000}
			/>
		</div>
		{/if}
	</div>
{/if}

<style>
	.streaming-container {
		max-width: 800px;
		margin: 0 auto;
		padding: var(--space-6);
	}

	.progress-section {
		margin-bottom: var(--space-8);
	}

	.content-section {
		min-height: 400px;
		position: relative;
	}

	/* Error Display */
	.error-display {
		padding: var(--space-6);
		background: linear-gradient(135deg, rgba(254, 242, 242, 0.9), rgba(254, 226, 226, 0.6));
		border: 1px solid rgba(239, 68, 68, 0.1);
		border-left: 3px solid rgba(239, 68, 68, 0.3);
		border-radius: var(--r-xl);
		margin-bottom: var(--space-6);
	}

	.error-header {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}

	.error-emoji {
		font-size: 2rem;
		flex-shrink: 0;
	}

	.error-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.3deg);
	}

	.error-message {
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	.error-actions {
		display: flex;
		gap: var(--space-3);
		flex-wrap: wrap;
	}

	/* Completion Display */
	.completion-display {
		padding: var(--space-6);
		background: linear-gradient(135deg, rgba(236, 253, 245, 0.9), rgba(209, 250, 229, 0.6));
		border: 1px solid rgba(34, 197, 94, 0.1);
		border-left: 3px solid rgba(34, 197, 94, 0.3);
		border-radius: var(--r-xl);
		margin-bottom: var(--space-6);
	}

	.completion-header {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
	}

	.completion-emoji {
		font-size: 2rem;
		flex-shrink: 0;
		animation: celebration 1s ease-in-out;
	}

	@keyframes celebration {
		0%, 100% { transform: scale(1) rotate(0deg); }
		25% { transform: scale(1.2) rotate(-5deg); }
		50% { transform: scale(1.1) rotate(5deg); }
		75% { transform: scale(1.2) rotate(-3deg); }
	}

	.completion-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		transform: rotate(-0.3deg);
	}

	.completion-message {
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	/* Loading Display */
	.loading-display, .initial-loading {
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 300px;
	}

	/* Debug Information */
	.debug-info {
		margin-top: var(--space-6);
		padding: var(--space-4);
		background: var(--surface);
		border-radius: var(--r-lg);
		border: 1px solid rgba(28, 25, 23, 0.08);
	}

	.debug-content {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--muted);
		background: transparent;
		margin: 0;
		overflow-x: auto;
	}

	/* Responsive adjustments */
	@media (max-width: 640px) {
		.streaming-container {
			padding: var(--space-4);
		}
		
		.error-actions {
			flex-direction: column;
		}
	}
</style>