<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import GenerationOrchestrator from '$lib/components/GenerationOrchestrator.svelte';
	import { itinerary } from '$lib/stores';
	import type { ItineraryResponse } from '$lib/types';

	// Get job ID from URL params
	$: jobId = $page.params.jobId;
	
	let generationStartTime = Date.now();

	// Handle successful completion
	function handleGenerationComplete(event: CustomEvent<ItineraryResponse>) {
		const result = event.detail;
		itinerary.set(result);
		console.log('✅ Generation complete, navigating to itinerary');
		// Navigate to full itinerary view
		goto('/itinerary');
	}

	// Handle early access (skeleton preview)
	function handleEarlyAccess(event: CustomEvent) {
		const { skeleton, quality, jobId } = event.detail;
		console.log('🔍 Early access requested for skeleton:', { skeleton, quality, jobId });
		// Could navigate to preview page or show modal
	}

	// Handle retry
	function handleRetry(event: CustomEvent) {
		const { jobId } = event.detail;
		console.log('🔄 Retry requested for job:', jobId);
		// Navigate back to form
		goto('/');
	}

	// Auto-redirect if no job ID
	onMount(() => {
		if (!jobId) {
			goto('/');
		}
	});
</script>

<svelte:head>
	<title>Crafting Your Adventure - WanderCraft</title>
	<meta name="description" content="Your personalized itinerary is being crafted..." />
</svelte:head>

<div class="generation-page">
	<!-- Beautiful header with trip context -->
	<header class="generation-header">
		<div class="header-content">
			<h1 class="generation-title">Crafting Your Adventure</h1>
			<p class="generation-subtitle">Our AI is designing your perfect itinerary...</p>
		</div>
		
		<!-- Elegant progress indicator -->
		<div class="progress-container">
			<div class="progress-bar">
				<div class="progress-fill"></div>
			</div>
		</div>
	</header>

	<!-- Main generation content -->
	<main class="generation-main">
		{#if jobId}
			<GenerationOrchestrator 
				{jobId}
				showDebugInfo={false}
				on:complete={handleGenerationComplete}
				on:earlyAccess={handleEarlyAccess}
				on:retry={handleRetry}
			/>
		{:else}
			<div class="error-state">
				<p>No generation job found. Redirecting...</p>
			</div>
		{/if}
	</main>

	<!-- Footer with helpful context -->
	<footer class="generation-footer">
		<p class="footer-text">
			<span class="footer-icon">✨</span>
			Creating something special just for you
		</p>
	</footer>
</div>

<style>
	.generation-page {
		min-height: 100vh;
		background: linear-gradient(135deg, #fafaf9 0%, #f7f5f3 100%);
		display: flex;
		flex-direction: column;
	}

	/* Header Styling */
	.generation-header {
		padding: var(--space-12) var(--space-8) var(--space-8);
		text-align: center;
		background: rgba(255, 255, 255, 0.8);
		backdrop-filter: blur(20px);
		border-bottom: 1px solid rgba(28, 25, 23, 0.08);
	}

	.header-content {
		max-width: 600px;
		margin: 0 auto;
	}

	.generation-title {
		font-family: var(--font-heading);
		font-size: var(--text-4xl);
		font-weight: 700;
		color: var(--ink);
		margin: 0 0 var(--space-4) 0;
		letter-spacing: -0.025em;
		line-height: var(--leading-tight);
	}

	.generation-subtitle {
		font-family: var(--font-body);
		font-size: var(--text-lg);
		color: var(--muted);
		margin: 0 0 var(--space-8) 0;
		line-height: var(--leading-relaxed);
	}

	/* Elegant Progress Bar */
	.progress-container {
		max-width: 400px;
		margin: 0 auto;
	}

	.progress-bar {
		width: 100%;
		height: 4px;
		background: rgba(28, 25, 23, 0.1);
		border-radius: var(--r-full);
		overflow: hidden;
		position: relative;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--accent), #ea580c);
		border-radius: var(--r-full);
		animation: progressPulse 2s ease-in-out infinite;
		width: 60%;
	}

	@keyframes progressPulse {
		0%, 100% { width: 20%; opacity: 0.8; }
		50% { width: 80%; opacity: 1; }
	}

	/* Main Content */
	.generation-main {
		flex: 1;
		padding: var(--space-8);
		display: flex;
		justify-content: center;
		align-items: flex-start;
	}

	/* Error State */
	.error-state {
		text-align: center;
		padding: var(--space-8);
		color: var(--muted);
		font-family: var(--font-body);
	}

	/* Footer */
	.generation-footer {
		padding: var(--space-6) var(--space-8);
		text-align: center;
		background: rgba(255, 255, 255, 0.6);
		backdrop-filter: blur(10px);
		border-top: 1px solid rgba(28, 25, 23, 0.05);
	}

	.footer-text {
		font-family: var(--font-handwriting);
		font-size: var(--text-base);
		color: var(--accent-muted);
		margin: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
	}

	.footer-icon {
		font-size: var(--text-lg);
	}

	/* Responsive Design */
	@media (max-width: 640px) {
		.generation-header {
			padding: var(--space-8) var(--space-4) var(--space-6);
		}

		.generation-title {
			font-size: var(--text-3xl);
		}

		.generation-subtitle {
			font-size: var(--text-base);
		}

		.generation-main {
			padding: var(--space-6) var(--space-4);
		}
	}
</style>