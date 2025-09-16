<script lang="ts">
	// New Architecture - Clean separation of concerns
	import ItineraryFormSimple from '$lib/components/ItineraryFormSimple.svelte';
	import StreamingContainer from '$lib/components/streaming/StreamingContainer.svelte';
	import LoadingOverlay from '$lib/components/LoadingOverlay.svelte';
	import Loading from '$lib/components/LoadingAnimation.svelte';
	
	// Services
	import { FormController } from '$lib/services/FormController';
	
	// Utils
	import { debugLog } from '$lib/utils/logger';
	
	// Legacy imports for fallback
	import { postItinerary, type JobState } from '$lib/api';
	import { itinerary } from '$lib/stores';
	import { resolveArtwork } from '$lib/artwork';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { FeatureFlags } from '$lib/utils/feature-flags';
	import type { ItineraryRequest, ItineraryResponse } from '$lib/types';
	import SharedItineraryBanner from '$lib/components/SharedItineraryBanner.svelte';
	import { showError, showSuccess } from '$lib/stores/toasts';

	// Artwork state interface for streaming progress synchronization
	interface ArtworkState {
		blur: number;
		brightness: number;
		scale: number;
		transition: string;
	}

	// Clean state management
	let mode: 'form' | 'streaming' | 'complete' | 'shared' = 'form';
	let currentRequest: ItineraryRequest | null = null;
	let currentStream: any = null; // StreamingState from orchestrator
	let formController = new FormController();

	// Shared itinerary state
	let isSharedItinerary = false;
	let shareMetadata: { created_at: string; expires_at: string } | null = null;
	let loadingShared = false;

	// Streaming mode validation
	$: streamingReady = mode === 'streaming' && currentRequest;
	
	// Legacy fallback state
	let loading = false;
	let backendState: JobState = 'queued';

	// Artwork reacts to the destination being typed
	let destForArt = '';
	$: art = resolveArtwork(destForArt);

	// Clean form submission handler
	async function handleFormSubmit(e: CustomEvent<Partial<ItineraryRequest>>) {
		debugLog.generation('Form submitted:', e.detail);
		debugLog.ui('HybridUI enabled:', FeatureFlags.hybridUI);
		debugLog.ui('OverlayMode enabled:', FeatureFlags.overlayMode);
		const payload = e.detail as ItineraryRequest;

		if (FeatureFlags.hybridUI) {
			debugLog.ui('Using hybrid UI architecture');
			// New architecture - use StreamingContainer
			try {
				currentRequest = payload;
				debugLog.generation('Setting currentRequest:', currentRequest);
				mode = 'streaming';
				debugLog.ui('Mode set to streaming');
				
				// Initialize artwork for overlay mode
				if (FeatureFlags.overlayMode) {
					debugLog.ui('Initializing overlay mode artwork');
					// Start with maximum blur/dim for smooth reveal
					applyArtworkState({
						blur: 6,
						brightness: 0.4,
						scale: 0.98,
						transition: 'all 400ms cubic-bezier(0.4, 0, 0.2, 1)'
					});
				}
				
				debugLog.ui('🚀 Starting streaming generation with new architecture');
				debugLog.ui('🔍 Template check - mode:', mode, 'currentRequest:', !!currentRequest);
			} catch (err) {
				debugLog.error('❌ Failed to start streaming generation:', err);
				mode = 'form';
				resetArtwork();
				alert('Failed to start generation. Please try again.');
			}
		} else {
			// Legacy flow fallback
			debugLog.ui('🔄 Using legacy job-based flow');
			loading = true;
			backendState = 'queued';
			try {
				const result = await postItinerary(payload, (s) => (backendState = s));
				itinerary.set(result);
				await new Promise((resolve) => setTimeout(resolve, 100));
			} catch (err) {
				debugLog.error(err);
				backendState = 'error';
				loading = false;
			}
		}
	}


	// Handle streaming error
	function handleStreamingError(event: CustomEvent<{ error: string; skeleton?: any }>) {
		debugLog.error('❌ Generation failed:', event.detail);
		// StreamingContainer handles error states internally
		// We could add global error handling here if needed
	}

	// Handle retry request from StreamingContainer
	function handleStreamingRetry() {
		debugLog.ui('🔄 Retrying generation');
		mode = 'form';
		currentRequest = null;
	}

	function onDestChange(e: CustomEvent<string>) {
		destForArt = e.detail || '';
	}

	// Artwork synchronization with streaming progress
	function applyArtworkState(artworkState: ArtworkState) {
		if (typeof document === 'undefined') return; // SSR safety
		
		const { blur, brightness, scale, transition } = artworkState;
		
		// Apply CSS custom properties for smooth artwork animation
		document.documentElement.style.setProperty('--art-blur', `${blur.toFixed(2)}px`);
		document.documentElement.style.setProperty('--art-brightness', brightness.toFixed(3));
		document.documentElement.style.setProperty('--art-scale', scale.toFixed(3));
		document.documentElement.style.setProperty('--art-transition', transition);
	}

	// Reset artwork to default state
	function resetArtwork() {
		if (typeof document === 'undefined') return; // SSR safety
		
		document.documentElement.style.setProperty('--art-blur', '0px');
		document.documentElement.style.setProperty('--art-brightness', '0.7');
		document.documentElement.style.setProperty('--art-scale', '1.0');
		document.documentElement.style.setProperty('--art-transition', 'all 800ms cubic-bezier(0.4, 0, 0.2, 1)');
	}

	// Enhanced streaming handlers with overlay mode
	function handleStreamingStateChange(state: any) {
		currentStream = state;
		debugLog.ui('🔄 Streaming state update:', state);
	}

	function handleStreamingComplete(event: CustomEvent<ItineraryResponse>) {
		debugLog.ui('✅ Generation completed:', event.detail);
		
		if (FeatureFlags.overlayMode) {
			// Reset artwork to crisp state
			resetArtwork();
			// Give brief moment to see completion, then navigate
			setTimeout(() => {
				mode = 'complete';
				goto('/itinerary');
			}, 1500);
		} else {
			// Legacy behavior
			mode = 'complete';
			setTimeout(() => {
				goto('/itinerary');
			}, 2000);
		}
	}

	function handleOverlayRetry() {
		debugLog.ui('🔄 Retrying from overlay');
		mode = 'form';
		currentRequest = null;
		currentStream = null;
		resetArtwork();
	}

	function handleOverlayCancel() {
		debugLog.ui('❌ Canceling from overlay');
		mode = 'form';
		currentRequest = null;
		currentStream = null;
		resetArtwork();
	}

	function handleOverlayUseSkeleton(event: CustomEvent<any>) {
		debugLog.ui('📖 Using skeleton version:', event.detail);
		// Convert skeleton to minimal itinerary and navigate
		// This would implement the graceful error recovery
		goto('/itinerary');
	}

	// Calculate days for overlay display
	function deriveDays(request: ItineraryRequest | null): number | null {
		if (!request) return null;
		if (request.duration_days) return request.duration_days;
		if (request.start_date && request.end_date) {
			const start = new Date(request.start_date);
			const end = new Date(request.end_date);
			return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
		}
		return null;
	}

	function handleFinish() {
		loading = false;
		// Navigate to itinerary page after loading finishes
		if ($itinerary) {
			goto('/itinerary');
		}
	}

	// Shared itinerary detection and loading
	async function checkForSharedItinerary() {
		const urlParams = new URLSearchParams($page.url.search);
		const sharedId = urlParams.get('shared');

		if (sharedId) {
			debugLog.ui('🔗 Detected shared itinerary ID:', sharedId);
			loadingShared = true;
			mode = 'shared';

			try {
				const response = await fetch(`/api/shared/${sharedId}`);

				if (response.status === 404) {
					debugLog.error('❌ Shared itinerary not found');
					showError('Share Not Found', 'This shared itinerary could not be found. It may have been deleted.');
					mode = 'form';
					return;
				}

				if (response.status === 410) {
					debugLog.error('❌ Shared itinerary expired');
					showError('Share Expired', 'This shared itinerary has expired and is no longer available.');
					mode = 'form';
					return;
				}

				if (!response.ok) {
					throw new Error(`Failed to load shared itinerary: ${response.status}`);
				}

				const data = await response.json();
				debugLog.ui('✅ Loaded shared itinerary:', data);

				// Set the itinerary in store
				itinerary.set(data.itinerary);

				// Set shared metadata
				isSharedItinerary = true;
				shareMetadata = {
					created_at: data.created_at,
					expires_at: data.expires_at
				};

				// Store share metadata temporarily for the itinerary page
				sessionStorage.setItem('temp-share-metadata', JSON.stringify(shareMetadata));

				// Clean up URL (optional - removes ?shared=xxx from address bar)
				const url = new URL($page.url);
				url.searchParams.delete('shared');
				window.history.replaceState({}, '', url);

				// Show brief success message and navigate immediately
				showSuccess('Shared Itinerary Loaded', 'Redirecting to your shared travel plan...');

				// Navigate immediately - no arbitrary delay
				goto('/itinerary');

			} catch (error) {
				debugLog.error('❌ Failed to load shared itinerary:', error);
				showError(
					'Loading Failed',
					'Unable to load the shared itinerary. Please check your connection and try again.'
				);
				mode = 'form';
			} finally {
				loadingShared = false;
			}
		}
	}

	// Mount handler to check for shared itinerary
	onMount(() => {
		checkForSharedItinerary();
	});
	
	// Debug helpers for template
	function logDebugMessage(message: string) {
		debugLog.ui(message);
		return true;
	}
</script>

<!-- Clean Architecture - 12-Column Grid Layout System -->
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

	<!-- Main Content Grid - Asymmetrical Layout -->
	<main class="main-grid">
		<!-- Content Area: Left Column (~60%) -->
		<section class="content-area">
			{#if mode === 'form'}
				<!-- Clean minimal design - just the form -->
				<div class="form-container">
					<ItineraryFormSimple 
						on:submit={handleFormSubmit} 
						on:destinationChange={onDestChange}
					/>
				</div>

			{:else if mode === 'streaming' && currentRequest}
				<StreamingContainer 
					request={currentRequest}
					overlayMode={FeatureFlags.overlayMode}
					on:complete={handleStreamingComplete}
					on:error={handleStreamingError}
					on:retry={handleStreamingRetry}
					on:stateChange={handleStreamingStateChange}
					on:artworkSync={(e) => applyArtworkState(e.detail)}
				/>

			{:else if mode === 'complete'}
				<!-- Simple completion state - brief success message before navigation -->
				<div class="success-container">
					<div class="success-header">
						<span class="success-emoji">🎉</span>
						<h2>Your adventure is ready!</h2>
						<p>Redirecting you to your personalized itinerary...</p>
					</div>
				</div>

			{:else if mode === 'shared'}
				<!-- Shared itinerary loading state -->
				<div class="shared-loading-container">
					<div class="shared-loading-header">
						<span class="shared-loading-icon">🔗</span>
						<h2>Loading Shared Itinerary</h2>
						<p>Getting your shared travel plan ready...</p>
					</div>
					<div class="loading-spinner-large"></div>
				</div>

			{:else}
				<!-- Fallback loading state -->
				<div class="fallback-loading">
					<Loading visible={true} backendState="queued" totalMs={10000} />
				</div>
			{/if}
		</section>

		<!-- Breathing Room: Right Column (~40%) - Empty space for artwork -->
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
	/* 12-COLUMN GRID SYSTEM - Clean Architecture */

	/* Grid Container - Paper-textured Foundation */
	.grid-container {
		min-height: 100vh;
		background: var(--paper);
		background-image: 
			radial-gradient(circle at 20% 80%, rgba(28, 25, 23, 0.01) 1px, transparent 1px),
			radial-gradient(circle at 80% 20%, rgba(28, 25, 23, 0.01) 1px, transparent 1px);
		background-size: 60px 60px, 80px 80px;
		position: relative;
		overflow-x: hidden;
	}

	/* Artwork Layer - Distinct Layer Behind Content */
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
	
	/* Gradient Fade Integration */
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
		filter: brightness(var(--art-brightness, 0.7)) contrast(1.3) saturate(0.4) blur(var(--art-blur, 0px));
		transform: translateX(var(--art-nudge, 0)) scale(var(--art-scale, 1.0));
		transition: var(--art-transition, all 0.8s cubic-bezier(0.4, 0, 0.2, 1));
		opacity: 0.5;
		mask: linear-gradient(
			to right,
			transparent 0%,
			rgba(0, 0, 0, 0.2) 30%,
			rgba(0, 0, 0, 0.6) 60%,
			rgba(0, 0, 0, 0.8) 80%,
			rgba(0, 0, 0, 1) 100%
		);
	}

	/* Main Asymmetrical Grid */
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

	/* Content Area - Left Column */
	.content-area {
		grid-column: 1;
		background: transparent;
		padding: 0;
	}

	/* Artwork Space - Right Column */
	.breathing-space {
		grid-column: 2;
		position: relative;
	}


	/* Container Styles */
	.form-container {
		background: transparent;
		padding: 0;
		position: relative;
	}

	/* Success State */
	.success-container {
		text-align: center;
		padding: 3rem 0;
	}

	.success-header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
	}

	.success-emoji {
		font-size: 4rem;
		animation: celebration 2s ease-in-out infinite;
	}

	@keyframes celebration {
		0%, 100% { transform: scale(1) rotate(0deg); }
		25% { transform: scale(1.1) rotate(-3deg); }
		75% { transform: scale(1.1) rotate(3deg); }
	}

	.success-header h2 {
		font-family: var(--font-handwriting);
		font-size: var(--text-2xl);
		color: var(--accent);
		margin: 0;
		transform: rotate(-0.3deg);
	}

	.success-header p {
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	/* Shared Loading State */
	.shared-loading-container {
		text-align: center;
		padding: 3rem 0;
	}

	.shared-loading-header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		margin-bottom: 2rem;
	}

	.shared-loading-icon {
		font-size: 3rem;
		animation: pulse 2s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.7; transform: scale(1.05); }
	}

	.shared-loading-header h2 {
		font-family: var(--font-handwriting);
		font-size: var(--text-2xl);
		color: #0ea5e9;
		margin: 0;
		transform: rotate(-0.2deg);
	}

	.shared-loading-header p {
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	.loading-spinner-large {
		width: 32px;
		height: 32px;
		border: 3px solid #e2e8f0;
		border-radius: 50%;
		border-top-color: #0ea5e9;
		animation: spin 1s linear infinite;
		margin: 0 auto;
	}

	/* Features Section */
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

	/* Responsive Design */
	@media (max-width: 1400px) {
		.main-grid {
			gap: 1.25rem;
			padding: 1.5rem;
		}
	}

	@media (max-width: 768px) {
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

	/* Accessibility */
	@media (prefers-reduced-motion: reduce) {
		.artwork-image {
			transition: none;
		}

		.grid-container:hover .artwork-image {
			transform: translateX(var(--art-nudge, 0));
			scale: 1;
		}

		.success-emoji {
			animation: none;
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
</style>