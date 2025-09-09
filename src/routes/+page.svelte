<script lang="ts">
	import Loading from '$lib/components/LoadingAnimation.svelte';
	import ItineraryFormSimple from '$lib/components/ItineraryFormSimple.svelte';
	import { generateItineraryStream, postItinerary, type JobState, type StreamingState } from '$lib/api';
	import { itinerary } from '$lib/stores';
	import { resolveArtwork } from '$lib/artwork';
	import { goto } from '$app/navigation';
	import { FeatureFlags } from '$lib/utils/feature-flags';
	import type { ItineraryRequest, ItineraryResponse } from '$lib/types';

	// Generation state - simplified for inline streaming
	let generationState: 'form' | 'streaming' | 'complete' = 'form';
	let currentStream: StreamingState | null = null;
	let loading = false;
	let backendState: JobState = 'queued'; // Fallback for legacy flow

	// Artwork reacts to the destination being typed
	let destForArt = '';
	$: art = resolveArtwork(destForArt);

	async function handleFormSubmit(e: CustomEvent<Partial<ItineraryRequest>>) {
		const payload = e.detail as ItineraryRequest;

		if (FeatureFlags.hybridUI) {
			// New inline streaming flow - no navigation needed
			try {
				generationState = 'streaming';
				currentStream = null;

				await generateItineraryStream(payload, {
					onUpdate: (state) => {
						currentStream = state;
						console.log('🔄 Stream update:', state.stage, state.progress + '%');
					},
					onComplete: (result) => {
						itinerary.set(result);
						generationState = 'complete';
						console.log('✅ Streaming complete - navigating to itinerary');
						// Navigate to itinerary view after completion
						setTimeout(() => goto('/itinerary'), 1000);
					},
					onError: (error, skeleton) => {
						console.error('❌ Streaming failed:', error);
						// Enhanced error handling with graceful degradation
						if (skeleton && currentStream) {
							currentStream = { 
								...currentStream, 
								stage: 'error', 
								error,
								canRetry: true,
								// Better error messaging for timeout scenarios
								message: error.includes('Connection') ? 
									'Connection lost, but your trip structure is ready!' :
									'Something went wrong, but we saved your progress'
							};
						} else {
							generationState = 'form';
							currentStream = null;
							// More user-friendly error alert
							const friendlyError = error.includes('rate limit') ? 
								'Please wait a moment before trying again.' :
								error.includes('timeout') || error.includes('Connection') ?
								'The connection timed out, but you can try again.' :
								'Something went wrong. Please try again.';
							alert(friendlyError);
						}
					}
				});

			} catch (err) {
				console.error('❌ Failed to start streaming generation:', err);
				generationState = 'form';
				alert('Failed to start generation. Please try again.');
			}
		} else {
			// Fallback to original polling flow for compatibility
			loading = true;
			backendState = 'queued';
			try {
				const result = await postItinerary(payload, (s) => (backendState = s));
				itinerary.set(result);
				await new Promise((resolve) => setTimeout(resolve, 100));
			} catch (err) {
				console.error(err);
				backendState = 'error';
				loading = false;
			}
		}
	}

	function onDestChange(e: CustomEvent<string>) {
		destForArt = e.detail || '';
	}

	function handleFinish() {
		loading = false;
		// Navigate to itinerary page after loading finishes
		if ($itinerary) {
			goto('/itinerary');
		}
	}

	// Handle retry from streaming error state
	function handleRetryStreaming() {
		console.log('🔄 Retrying streaming generation');
		generationState = 'form';
		currentStream = null;
	}

	// Debug function for testing streaming UI states
	function testStreamingStates() {
		if (!import.meta.env.DEV) return;
		
		console.log('🧪 Testing streaming states...');
		generationState = 'streaming';
		
		// Test analyzing state
		currentStream = {
			stage: 'analyzing',
			message: 'Analyzing your destination...',
			progress: 0
		};
		
		setTimeout(() => {
			// Test skeleton ready state
			currentStream = {
				stage: 'skeleton_ready',
				message: 'Great trip structure found! Adding detailed activities...',
				progress: 15,
				skeleton: {
					architecture: {
						pattern: 'single_base',
						rationale: 'Perfect single-base approach for Paris with 3 days - ideal for exploring the city without constant moves'
					},
					timeline: [
						{ day_index: 0, date: '2024-12-01', base_location: 'Paris', is_travel_day: false },
						{ day_index: 1, date: '2024-12-02', base_location: 'Paris', is_travel_day: false },
						{ day_index: 2, date: '2024-12-03', base_location: 'Paris', is_travel_day: false }
					],
					unique_bases: ['Paris']
				},
				quality: {
					score: 95,
					preview_mode: 'full',
					strengths: ['Perfect single-base approach for Paris'],
					issues: []
				}
			};
		}, 2000);
		
		setTimeout(() => {
			// Test generating state
			currentStream = {
				...currentStream,
				stage: 'generating',
				message: 'Building your perfect itinerary...',
				progress: 60
			};
		}, 4000);
		
		// Test error state (uncomment to test)
		// setTimeout(() => {
		// 	currentStream = {
		// 		...currentStream,
		// 		stage: 'error',
		// 		message: 'Something went wrong',
		// 		error: 'Connection failed. Please try again.',
		// 		canRetry: true
		// 	};
		// }, 6000);
	}
</script>

<!-- 12-Column Grid Layout System -->
<div class="grid-container">
	<!-- Artwork Layer - Distinct layer behind content -->
	<div class="artwork-layer">
		<img
			src={art.src}
			alt="Travel destination artwork"
			class="artwork-image"
			style="--art-nudge: {art.nudgeVw ?? 0}vw;"
		/>
	</div>

	<!-- Main Content Grid - 12 Columns -->
	<main class="main-grid">
		<!-- Content Area: Soft Focus Form -->
		<section class="content-area">
			<!-- Form or Streaming Section -->
			{#if generationState === 'form'}
				<div class="form-container">
					<ItineraryFormSimple 
						bind:destination={destForArt}
						on:submit={handleFormSubmit} 
						on:destinationChange={onDestChange}
					/>
					
					<!-- Debug button for development -->
					{#if import.meta.env.DEV}
						<div style="margin-top: 1rem; text-align: center;">
							<button 
								type="button" 
								on:click={testStreamingStates}
								style="padding: 0.5rem 1rem; background: #ddd; border: none; border-radius: 4px; cursor: pointer;"
							>
								🧪 Test Streaming UI
							</button>
						</div>
					{/if}
				</div>
			{:else if generationState === 'streaming' && currentStream}
				<section class="streaming-container">
					<!-- Accessibility: Live region for screen readers -->
					<div aria-live="polite" aria-label="Generation progress" class="sr-only">
						{currentStream.message}
						{#if currentStream.progress}
							Progress: {Math.round(currentStream.progress)}%
						{/if}
						{#if currentStream.jobId}
							Job ID: {currentStream.jobId}
						{/if}
					</div>
					
					<!-- Path-Based UX Implementation -->
					<div class="streaming-progress">
						<!-- Progress Header -->
						<div class="progress-header">
							<div class="progress-info">
								<h2 class="progress-title">
									{#if currentStream.stage === 'analyzing'}
										🎯 {currentStream.message}
									{:else if currentStream.stage === 'anticipation'}
										✨ {currentStream.message}
									{:else if currentStream.stage === 'skeleton_ready'}
										🗺️ {currentStream.message}
									{:else if currentStream.stage === 'generating'}
										🎨 {currentStream.message}
									{:else if currentStream.stage === 'complete'}
										🎉 {currentStream.message}
									{:else if currentStream.stage === 'error'}
										😅 Something went wrong
									{/if}
								</h2>
							</div>

							<!-- Progress Bar -->
							{#if currentStream.stage !== 'complete' && currentStream.stage !== 'error'}
								<div class="progress-bar">
									<div 
										class="progress-fill" 
										style="--progress: {currentStream.progress}%"
									></div>
								</div>
								<div class="progress-meta">
									<span class="progress-percentage">{currentStream.progress}%</span>
								</div>
							{/if}
						</div>

						<!-- Path C: Anticipation Panel (Branded Progress) -->
						{#if currentStream.stage === 'anticipation' && currentStream.tripGlance}
							<div class="anticipation-panel">
								<div class="trip-at-glance">
									<div class="glance-item">
										<span class="glance-label">Duration</span>
										<span class="glance-value">{currentStream.tripGlance.days} days</span>
									</div>
									<div class="glance-item">
										<span class="glance-label">Style</span>
										<span class="glance-value">{currentStream.tripGlance.pattern}</span>
									</div>
									<div class="glance-item">
										<span class="glance-label">Focus</span>
										<span class="glance-value">{currentStream.tripGlance.location}</span>
									</div>
								</div>
								<p class="anticipation-copy">Building your perfect city adventure with local insights...</p>
							</div>
						{/if}

						<!-- Path B: Full Skeleton Preview -->
						{#if currentStream.stage === 'skeleton_ready' && currentStream.skeletonEnhanced}
							<div class="skeleton-preview">
								<div class="skeleton-header">
									<h3>🗺️ Your Trip Structure</h3>
									<div class="pattern-badge">
										{currentStream.skeletonEnhanced.patternBadge}
									</div>
								</div>
								
								<!-- Bases with nights -->
								<div class="bases-chips">
									{#each currentStream.skeletonEnhanced.basesChips as base}
										<div class="base-chip">
											<span class="base-name">{base.name}</span>
											<span class="base-nights">{base.nights}n</span>
										</div>
									{/each}
								</div>
								
								<!-- Timeline with relocation markers -->
								<div class="enhanced-timeline">
									{#each currentStream.skeleton.timeline as day}
										<div class="timeline-day" class:travel-day={day.is_travel_day}>
											<span class="day-number">Day {day.day_index + 1}</span>
											<span class="location">{day.base_location}</span>
											{#if day.is_travel_day}
												<span class="relocation-marker">→ Moving day</span>
											{/if}
										</div>
									{/each}
								</div>
								
								<!-- Why this structure? -->
								{#if currentStream.skeletonEnhanced.reasoning}
									<details class="reasoning">
										<summary>💡 Why this structure?</summary>
										<p>{currentStream.skeletonEnhanced.reasoning}</p>
									</details>
								{/if}
								
								<div class="status-chip">
									Drafting your daily adventures...
								</div>
							</div>
						{/if}

						<!-- Error State with Enhanced Recovery -->
						{#if currentStream.stage === 'error'}
							<div class="error-state">
								<p class="error-message">{currentStream.error}</p>
								{#if currentStream.skeleton}
									<div class="error-recovery-options">
										<h4>Recovery Options:</h4>
										<ul>
											<li>✨ Retry full generation (recommended)</li>
											<li>📄 Use the skeleton preview to start planning</li>
											<li>🔧 Try again with different settings</li>
										</ul>
									</div>
								{/if}
								<div class="error-actions">
									<button class="btn btn-primary" on:click={handleRetryStreaming}>
										{currentStream.skeleton ? '🔄 Retry Full Generation' : '🔄 Try Again'}
									</button>
									{#if currentStream.skeleton}
										<button class="btn btn-secondary" on:click={() => goto('/itinerary')}>
											📄 Use Skeleton Preview
										</button>
									{/if}
								</div>
							</div>
						{/if}
					</div>
				</section>
			{/if}
		</section>

		<!-- Breathing Room: Columns 7-12 (Empty space for artwork) -->
		<div class="breathing-space"></div>
	</main>

	<!-- Key Features Section - Below the fold -->
	<section class="features-section">
		<div class="features-grid">
			<article class="feature-card">
				<div class="feature-icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
						<circle cx="12" cy="10" r="3" />
					</svg>
				</div>
				<h3 class="feature-title">Beyond the Obvious</h3>
				<p class="feature-description">
					Our AI discovers hidden gems and local favorites tailored to your unique interests,
					creating a trip that's truly yours.
				</p>
			</article>

			<article class="feature-card">
				<div class="feature-icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<circle cx="12" cy="12" r="10" />
						<polyline points="12,6 12,12 16,14" />
					</svg>
				</div>
				<h3 class="feature-title">Perfectly Paced</h3>
				<p class="feature-description">
					From travel times to opening hours and local holidays, we handle the complex logistics so
					your plan is always feasible and enjoyable.
				</p>
			</article>

			<article class="feature-card">
				<div class="feature-icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
						<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
						<polyline points="14,2 14,8 20,8" />
						<line x1="16" y1="13" x2="8" y2="13" />
						<line x1="16" y1="17" x2="8" y2="17" />
						<polyline points="10,9 9,9 8,9" />
					</svg>
				</div>
				<h3 class="feature-title">Beautifully Designed</h3>
				<p class="feature-description">
					Receive your plan in a stunning, interactive format that feels less like a document and
					more like a personal travel journal.
				</p>
			</article>
		</div>
	</section>
</div>

<!-- Fallback loader for non-hybrid flow -->
{#if !FeatureFlags.hybridUI}
	<Loading visible={loading} {backendState} totalMs={180000} holdCap={96} on:finish={handleFinish} />
{/if}

<style>
	/* 12-COLUMN GRID SYSTEM - Precise Layout Control */

	/* Grid Container - Paper-textured Foundation */
	.grid-container {
		min-height: 100vh;
		background: var(--paper); /* Clean paper white */
		background-image: 
			radial-gradient(circle at 20% 80%, rgba(28, 25, 23, 0.01) 1px, transparent 1px),
			radial-gradient(circle at 80% 20%, rgba(28, 25, 23, 0.01) 1px, transparent 1px);
		background-size: 60px 60px, 80px 80px;
		position: relative;
		overflow-x: hidden;
	}

	/* Artwork Layer - Distinct Layer Behind Content (z-0) */
	.artwork-layer {
		position: fixed;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding-right: 2rem;
	}
	
	/* Gradient Fade Integration - Seamless Blending */
	.artwork-layer::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 300px;
		background: linear-gradient(
			to right,
			var(--paper) 0%,
			rgba(250, 250, 249, 0.95) 20%,
			rgba(250, 250, 249, 0.8) 40%,
			rgba(250, 250, 249, 0.4) 70%,
			transparent 100%
		);
		z-index: 1;
	}

	.artwork-image {
		height: 85vh;
		width: auto;
		object-fit: contain;
		/* Elegant sketch effect suitable for paper background */
		filter: brightness(0.7) contrast(1.3) saturate(0.4);
		transform: translateX(var(--art-nudge, 0));
		transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1);
		opacity: 0.5;
		/* Dark mask for paper background - positioned behind gradient fade */
		mask: linear-gradient(
			to right,
			transparent 0%,
			rgba(0, 0, 0, 0.2) 30%,
			rgba(0, 0, 0, 0.6) 60%,
			rgba(0, 0, 0, 0.8) 80%,
			rgba(0, 0, 0, 1) 100%
		);
	}

	/* Main Asymmetrical Grid (z-10) - Magazine Layout */
	.main-grid {
		position: relative;
		z-index: 10;
		min-height: 100vh;
		display: grid;
		grid-template-columns: 1.2fr 0.8fr; /* ~60% content, ~40% artwork space */
		gap: 3rem;
		padding: 3rem 2rem;
		align-items: center;
		max-width: 1400px;
		margin: 0 auto;
	}

	/* Content Area - Left Column (60%) */
	.content-area {
		grid-column: 1; /* First column in asymmetrical layout */
		background: transparent;
		padding: 0;
	}

	/* Artwork Space - Right Column (40%) */
	.breathing-space {
		grid-column: 2; /* Second column in asymmetrical layout */
		/* Intentionally empty - this is where artwork shines through */
		position: relative;
	}

	/* Hero Section Styling */
	.hero-section {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.hero-headline {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.headline-primary {
		/* Roboto - The Structural Foundation */
		font-family:
			'Roboto',
			-apple-system,
			BlinkMacSystemFont,
			system-ui,
			sans-serif;
		font-size: clamp(3rem, 5vw, 4.5rem);
		font-weight: 600; /* Semi-bold for premium confidence */
		line-height: 0.95;
		color: var(--ink); /* Dark text for paper background */
		letter-spacing: -0.025em; /* Slightly tight for premium feel */
		text-shadow: none; /* Remove shadow for paper background */
	}

	.hero-description {
		/* Caveat - The Artistic Personality (for sub-headline) */
		font-family: 'Caveat', cursive;
		font-size: clamp(1.25rem, 2.2vw, 1.5rem);
		line-height: 1.6;
		color: var(--muted); /* Muted text for subtitle */
		font-weight: 500;
		opacity: 0.95;
		max-width: 32rem;
		font-style: normal;
		transform: rotate(-0.5deg); /* Subtle handwritten angle */
	}

	/* Form Container - Clean transparent wrapper */
	.form-container {
		background: transparent;
		padding: 0;
		position: relative;
	}

	/* Generation Container - Simple styling */
	.generation-container {
		background: transparent;
		padding: 0;
	}

	/* Features Section - Better integration with main content */
	.features-section {
		background: linear-gradient(135deg, rgba(194, 65, 12, 0.05) 0%, rgba(194, 65, 12, 0.02) 100%);
		border-top: 1px solid rgba(194, 65, 12, 0.1);
		padding: 4rem 2rem;
		margin-top: 4rem;
	}

	.features-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 2.5rem;
		max-width: 1200px;
		margin: 0 auto;
	}

	.feature-card {
		text-align: left;
		padding: 2rem 1.5rem;
		background: rgba(255, 255, 255, 0.7);
		border-radius: 16px;
		border: 1px solid rgba(194, 65, 12, 0.1);
		transition: all 0.3s ease;
		backdrop-filter: blur(10px);
	}

	.feature-card:hover {
		transform: translateY(-2px);
		background: rgba(255, 255, 255, 0.9);
		border-color: rgba(194, 65, 12, 0.3);
		box-shadow: 0 8px 24px rgba(194, 65, 12, 0.1);
	}

	.feature-icon {
		width: 48px;
		height: 48px;
		margin: 0 0 1.5rem 0;
		color: var(--accent, #C2410C);
		opacity: 0.9;
	}

	.feature-icon svg {
		width: 100%;
		height: 100%;
	}

	.feature-title {
		font-family: var(--font-heading, system-ui), sans-serif;
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--ink, #1C1917);
		margin: 0 0 1rem 0;
		letter-spacing: -0.01em;
	}

	.feature-description {
		font-family: var(--font-body, system-ui), sans-serif;
		font-size: 0.95rem;
		line-height: 1.6;
		color: var(--muted, #78716C);
		margin: 0;
		opacity: 0.9;
	}

	/* Dynamic Artwork Interaction */
	.grid-container:hover .artwork-image {
		transform: translateX(var(--art-nudge, 0)) scale(1.03);
		filter: brightness(0.8) contrast(1.4) saturate(0.6);
		opacity: 0.65;
	}

	/* Responsive Grid Adjustments */
	@media (max-width: 1400px) {
		.main-grid {
			gap: 1.25rem;
			padding: 1.5rem;
		}
	}

	@media (max-width: 1200px) {
		/* Adjust content to use more columns */
		.content-area {
			grid-column: 1 / 8; /* Spans columns 1-7 */
		}

		.breathing-space {
			grid-column: 8 / 13; /* Spans columns 8-12 */
		}
	}

	@media (max-width: 1024px) {
		.content-area {
			grid-column: 1 / 9; /* Spans columns 1-8 */
		}

		.breathing-space {
			grid-column: 9 / 13; /* Spans columns 9-12 */
		}

	}

	@media (max-width: 768px) {
		/* Mobile: Full width content */
		.main-grid {
			grid-template-columns: 1fr;
			padding: 1.5rem;
			padding-top: 35vh;
		}

		.content-area {
			grid-column: 1;
		}

		.breathing-space {
			display: none;
		}

		.artwork-layer {
			position: absolute;
			height: 35vh;
			justify-content: center;
		}

		.artwork-image {
			height: 25vh;
			opacity: 0.6;
			mask: linear-gradient(
				to bottom,
				rgba(255, 255, 255, 1) 0%,
				rgba(255, 255, 255, 0.8) 60%,
				transparent 100%
			);
		}

		.hero-section {
			text-align: center;
			gap: 1.25rem;
		}
	}

	@media (max-width: 640px) {
		.main-grid {
			padding: 1rem;
		}


		.headline-primary {
			font-size: clamp(2.5rem, 8vw, 3.5rem);
		}
	}

	/* High Contrast Mode */
	@media (prefers-contrast: high) {
		.grid-container {
			background: #000;
		}

		.artwork-image {
			filter: invert(1) brightness(1.8) contrast(2);
		}

	}

	/* === ACCESSIBILITY === */
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	/* === PATH-BASED STREAMING COMPONENT STYLES === */
	
	.streaming-container {
		background: transparent;
		padding: 0;
	}

	.streaming-progress {
		max-width: 700px;
		margin: 0 auto;
	}

	/* Progress Header */
	.progress-header {
		margin-bottom: var(--space-8);
		text-align: center;
	}

	.progress-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-2xl);
		font-weight: 600;
		color: var(--accent);
		margin: 0 0 var(--space-4) 0;
		transform: rotate(-0.5deg);
	}

	/* Progress Bar */
	.progress-bar {
		width: 100%;
		height: 8px;
		background: var(--surface);
		border-radius: var(--r-full);
		overflow: hidden;
		margin-bottom: var(--space-2);
	}

	.progress-fill {
		height: 100%;
		width: var(--progress);
		background: linear-gradient(90deg, var(--accent) 0%, rgba(194, 65, 12, 0.8) 100%);
		border-radius: var(--r-full);
		transition: width var(--duration-normal) var(--ease-out);
		position: relative;
	}

	.progress-fill::after {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		width: 20px;
		height: 100%;
		background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.3) 100%);
		animation: shimmer 2s ease-in-out infinite;
	}

	@keyframes shimmer {
		0%, 100% { opacity: 0; }
		50% { opacity: 1; }
	}

	.progress-meta {
		display: flex;
		justify-content: center;
		font-size: var(--text-sm);
		margin-bottom: var(--space-6);
	}

	.progress-percentage {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
	}

	/* Skeleton Preview */
	.skeleton-preview {
		background: rgba(255, 255, 255, 0.95);
		border: 1px solid rgba(28, 25, 23, 0.06);
		border-radius: var(--space-6);
		padding: var(--space-8);
		box-shadow: 
			0 1px 3px rgba(28, 25, 23, 0.04),
			0 8px 24px rgba(28, 25, 23, 0.06);
		margin-bottom: var(--space-6);
		backdrop-filter: blur(20px);
	}

	.skeleton-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--space-6);
	}

	.skeleton-header h3 {
		font-family: var(--font-heading);
		font-size: var(--text-xl);
		color: var(--ink);
		margin: 0;
	}

	.quality-score {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--accent);
		background: var(--accent-wash);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-md);
	}

	.trip-architecture {
		margin-bottom: var(--space-6);
	}

	.trip-architecture p {
		font-family: var(--font-body);
		margin: 0 0 var(--space-2) 0;
		color: var(--ink);
	}

	/* Timeline */
	.timeline {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin-bottom: var(--space-6);
	}

	.timeline-day {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3);
		background: rgba(250, 250, 249, 0.8);
		border-radius: var(--r-md);
		border-left: 3px solid var(--accent-wash);
	}

	.day-number {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
		flex-shrink: 0;
	}

	.location {
		font-family: var(--font-body);
		color: var(--ink);
		flex: 1;
	}

	.travel-badge {
		font-size: var(--text-xs);
		color: var(--muted);
		background: rgba(194, 65, 12, 0.1);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-md);
	}

	/* Reasoning */
	.reasoning {
		margin-top: var(--space-4);
	}

	.reasoning summary {
		font-family: var(--font-body);
		font-weight: 500;
		color: var(--accent);
		cursor: pointer;
		margin-bottom: var(--space-2);
	}

	.reasoning p {
		font-family: var(--font-body);
		color: var(--muted);
		font-style: italic;
		margin: var(--space-2) 0 0 var(--space-4);
		line-height: var(--leading-relaxed);
	}

	/* Path C: Anticipation Panel */
	.anticipation-panel {
		background: rgba(255, 255, 255, 0.95);
		border: 1px solid rgba(28, 25, 23, 0.06);
		border-radius: var(--space-6);
		padding: var(--space-8);
		margin-bottom: var(--space-6);
		backdrop-filter: blur(20px);
	}

	.trip-at-glance {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-4);
		margin-bottom: var(--space-6);
	}

	.glance-item {
		text-align: center;
		padding: var(--space-3);
		background: rgba(194, 65, 12, 0.05);
		border-radius: var(--r-lg);
	}

	.glance-label {
		display: block;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.1em;
		margin-bottom: var(--space-1);
	}

	.glance-value {
		display: block;
		font-family: var(--font-heading);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent);
	}

	.anticipation-copy {
		font-family: var(--font-handwriting);
		font-size: var(--text-base);
		color: var(--muted);
		text-align: center;
		margin: 0;
		font-style: italic;
		transform: rotate(-0.3deg);
	}

	/* Path B: Enhanced Skeleton Preview */
	.pattern-badge {
		background: var(--accent);
		color: white;
		padding: var(--space-1) var(--space-3);
		border-radius: var(--r-full);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.bases-chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: var(--space-6) 0;
	}

	.base-chip {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		background: rgba(194, 65, 12, 0.1);
		border: 1px solid rgba(194, 65, 12, 0.2);
		border-radius: var(--r-lg);
		padding: var(--space-2) var(--space-3);
	}

	.base-name {
		font-family: var(--font-body);
		color: var(--ink);
		font-weight: 500;
	}

	.base-nights {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--accent);
		background: rgba(194, 65, 12, 0.2);
		padding: 2px var(--space-1);
		border-radius: var(--r-sm);
	}

	.enhanced-timeline {
		margin: var(--space-6) 0;
	}

	.timeline-day.travel-day {
		background: rgba(194, 65, 12, 0.05);
		border-left-color: var(--accent);
	}

	.relocation-marker {
		font-size: var(--text-xs);
		color: var(--accent);
		font-weight: 600;
		background: rgba(194, 65, 12, 0.1);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-sm);
	}

	.status-chip {
		text-align: center;
		background: rgba(194, 65, 12, 0.1);
		color: var(--accent);
		padding: var(--space-2) var(--space-4);
		border-radius: var(--r-full);
		font-size: var(--text-sm);
		font-weight: 500;
		margin-top: var(--space-4);
	}

	/* Error State */
	.error-state {
		text-align: center;
		padding: var(--space-6);
		background: rgba(239, 68, 68, 0.05);
		border: 1px solid rgba(239, 68, 68, 0.2);
		border-radius: var(--space-6);
	}

	.error-message {
		font-family: var(--font-body);
		color: var(--ink);
		margin: 0 0 var(--space-4) 0;
	}

	.error-recovery-options {
		background: rgba(194, 65, 12, 0.05);
		border: 1px solid rgba(194, 65, 12, 0.1);
		border-radius: var(--r-lg);
		padding: var(--space-4);
		margin-bottom: var(--space-4);
	}

	.error-recovery-options h4 {
		font-family: var(--font-heading);
		color: var(--accent);
		margin: 0 0 var(--space-2) 0;
		font-size: var(--text-sm);
	}

	.error-recovery-options ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.error-recovery-options li {
		font-family: var(--font-body);
		color: var(--muted);
		margin-bottom: var(--space-1);
		font-size: var(--text-sm);
	}

	.error-actions {
		display: flex;
		justify-content: center;
		gap: var(--space-3);
	}

	/* Mobile Responsive */
	@media (max-width: 640px) {
		.streaming-progress {
			padding: var(--space-4);
		}
		
		.skeleton-header {
			flex-direction: column;
			gap: var(--space-2);
			align-items: flex-start;
		}
		
		.timeline-day {
			flex-direction: column;
			align-items: flex-start;
		}
		
		.error-actions {
			flex-direction: column;
		}

		/* Path C: Mobile adjustments */
		.trip-at-glance {
			grid-template-columns: 1fr;
			gap: var(--space-3);
		}

		.glance-item {
			display: flex;
			justify-content: space-between;
			align-items: center;
			text-align: left;
			padding: var(--space-3);
		}

		.glance-label {
			margin-bottom: 0;
		}

		/* Path B: Mobile adjustments */
		.bases-chips {
			justify-content: center;
		}

		.skeleton-header {
			text-align: center;
		}
	}

	/* Reduced Motion */
	@media (prefers-reduced-motion: reduce) {
		.artwork-image {
			transition: none;
		}

		.progress-fill {
			transition: none;
		}

		.progress-fill::after {
			animation: none;
			opacity: 0;
		}

		.grid-container:hover .artwork-image {
			transform: translateX(var(--art-nudge, 0));
			scale: 1;
		}
	}
</style>
