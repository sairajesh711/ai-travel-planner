<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { ItineraryResponse } from '../types';
	import { useJobPolling, getStatusDisplayText } from '../hooks/useJobPolling';
	import SkeletonPreview from './SkeletonPreview.svelte';
	import TextOnlyPreview from './TextOnlyPreview.svelte';
	import LoadingAnimation from './LoadingAnimation.svelte';

	export let jobId: string;
	export let showDebugInfo = false;

	const dispatch = createEventDispatcher();
	
	// Use job polling hook for reactive state management
	const { state } = useJobPolling(jobId);
	
	// Track when we've been in filling state for too long
	let fillingStartTime: number | null = null;
	let showEarlyAccess = false;
	
	$: if ($state.status === 'filling') {
		if (fillingStartTime === null) {
			fillingStartTime = Date.now();
		} else {
			// Show "Show me what you have so far" after 120 seconds
			const elapsed = Date.now() - fillingStartTime;
			showEarlyAccess = elapsed > 120000; // 120 seconds
		}
	} else {
		fillingStartTime = null;
		showEarlyAccess = false;
	}

	// Handle completion and dispatch result
	$: if ($state.status === 'done' && $state.result) {
		dispatch('complete', $state.result);
	}

	// Handle early access request
	function requestEarlyAccess() {
		if ($state.skeleton) {
			dispatch('earlyAccess', {
				skeleton: $state.skeleton,
				quality: $state.quality,
				jobId
			});
		}
	}

	// Handle retry on error
	function handleRetry() {
		dispatch('retry', { jobId });
	}

	// Dynamic personality for different stages
	const STAGE_PERSONALITIES = {
		queued: {
			emoji: '🎯',
			title: 'Getting excited...',
			subtitle: 'Your adventure is starting to take shape!'
		},
		skeleton_ready: {
			emoji: '✨',
			title: 'The bones are ready!',
			subtitle: 'Here\'s your trip outline while we craft the details...'
		},
		filling: {
			emoji: '🎨',
			title: 'Painting the details...',
			subtitle: 'Adding those special touches and insider tips!'
		},
		done: {
			emoji: '🎉',
			title: 'Your masterpiece is ready!',
			subtitle: 'Complete with detailed activities and local secrets.'
		},
		error: {
			emoji: '😅',
			title: 'Oops, creative block!',
			subtitle: 'Let\'s try that again - every artist needs a second take.'
		}
	};

	// Get progress percentage based on status
	function getProgress(status: string): number {
		switch (status) {
			case 'queued': return 5;
			case 'skeleton_ready': return 30;
			case 'filling': return 75;
			case 'done': return 100;
			case 'error': return 0;
			default: return 10;
		}
	}

	// Get current personality
	$: currentPersonality = STAGE_PERSONALITIES[$state.status] || STAGE_PERSONALITIES.queued;

	// Get estimated time with personality
	function getTimeEstimate(status: string): string {
		switch (status) {
			case 'queued': return 'Just a moment...';
			case 'skeleton_ready': return 'Almost there!';
			case 'filling': return 'Putting on the final touches...';
			case 'done': return 'Ready to explore! 🌟';
			case 'error': return 'Let\'s give it another shot';
			default: return 'Working our magic...';
		}
	}

	// Random encouraging messages during generation
	const PROGRESS_ENCOURAGEMENTS = [
		'Finding those hidden gems...',
		'Consulting local insiders...',
		'Crafting your perfect timing...',
		'Discovering secret spots...',
		'Balancing adventure with relaxation...',
		'Adding those special touches...'
	];

	// Get random encouragement
	function getRandomEncouragement(): string {
		return PROGRESS_ENCOURAGEMENTS[Math.floor(Math.random() * PROGRESS_ENCOURAGEMENTS.length)];
	}
</script>

<div class="generation-orchestrator">
	<!-- Progress Header -->
	<div class="progress-header">
		<div class="progress-info">
			<div class="progress-header-content">
				<span class="progress-emoji">{currentPersonality.emoji}</span>
				<h2 class="progress-title">
					{currentPersonality.title}
				</h2>
			</div>
			<p class="progress-subtitle">
				{currentPersonality.subtitle}
			</p>
		</div>

		<!-- Progress Bar -->
		{#if $state.status !== 'done' && !$state.error}
			<div class="progress-bar">
				<div 
					class="progress-fill" 
					style="--progress: {getProgress($state.status)}%"
					aria-valuenow={getProgress($state.status)}
					aria-valuemin="0"
					aria-valuemax="100"
					role="progressbar"
				></div>
			</div>
			<div class="progress-meta">
				<span class="progress-percentage">{getProgress($state.status)}%</span>
				<span class="time-estimate">{getTimeEstimate($state.status)}</span>
			</div>
		{/if}
	</div>

	<!-- Main Content Area -->
	<div class="content-area">
		{#if $state.error}
			<!-- Error State with Personality -->
			<div class="error-state journal-style">
				<div class="error-header">
					<span class="error-emoji">😅</span>
					<div>
						<h3 class="error-title">Creative hiccup!</h3>
						<p class="error-message">Even the best travel writers need a second draft. Let's try again!</p>
					</div>
				</div>
				<div class="error-actions">
					<button class="btn btn-primary journal-btn" on:click={handleRetry}>
						✨ Let's rewrite this story
					</button>
					{#if $state.skeleton}
						<button class="btn btn-secondary journal-btn" on:click={requestEarlyAccess}>
							📖 Keep this draft
						</button>
					{/if}
				</div>
			</div>
		
		{:else if $state.status === 'done' && $state.result}
			<!-- Completion State with Celebration -->
			<div class="completion-state journal-style">
				<div class="completion-header">
					<span class="completion-emoji">🎉</span>
					<div>
						<h3 class="completion-title">Your adventure story is complete!</h3>
						<p class="completion-message">
							Packed with local secrets, perfect timing, and unforgettable experiences.
						</p>
					</div>
				</div>
			</div>

		{:else if $state.status === 'skeleton_ready' && $state.skeleton && $state.quality}
			<!-- Skeleton Preview State -->
			<div class="skeleton-state">
				{#if $state.quality.preview_mode === 'full'}
					<SkeletonPreview skeleton={$state.skeleton} quality={$state.quality} />
				{:else if $state.quality.preview_mode === 'text'}
					<TextOnlyPreview skeleton={$state.skeleton} quality={$state.quality} />
				{:else}
					<!-- Fall back to loading animation for 'none' mode -->
					<LoadingAnimation 
						visible={true} 
						backendState="running" 
						totalMs={180000}
						hideProgressText={true}
					/>
				{/if}
			</div>

		{:else if $state.status === 'filling' && $state.skeleton && $state.quality}
			<!-- Filling State - Show skeleton + progress -->
			<div class="filling-state">
				{#if $state.quality.preview_mode === 'full'}
					<SkeletonPreview skeleton={$state.skeleton} quality={$state.quality} />
				{:else if $state.quality.preview_mode === 'text'}
					<TextOnlyPreview skeleton={$state.skeleton} quality={$state.quality} />
				{:else}
					<LoadingAnimation 
						visible={true} 
						backendState="running" 
						totalMs={180000}
						hideProgressText={true}
					/>
				{/if}
				
				<!-- Early Access Option with Personality -->
				{#if showEarlyAccess}
					<div class="early-access journal-style">
						<p class="early-access-text">✍️ Still crafting the perfect details...</p>
						<button class="btn btn-secondary journal-btn" on:click={requestEarlyAccess}>
							👀 Peek at the draft
						</button>
					</div>
				{/if}
			</div>

		{:else}
			<!-- Loading State -->
			<div class="loading-state">
				<LoadingAnimation 
					visible={true} 
					backendState="running" 
					totalMs={180000}
					hideProgressText={true}
				/>
			</div>
		{/if}
	</div>

	<!-- Debug Information -->
	{#if showDebugInfo}
		<details class="debug-info">
			<summary>Debug Information</summary>
			<pre class="debug-content">{JSON.stringify($state, null, 2)}</pre>
		</details>
	{/if}
</div>

<style>
	/* Generation Orchestrator - Paper Journal Aesthetic */
	.generation-orchestrator {
		max-width: 800px;
		margin: 0 auto;
		padding: var(--space-6);
	}

	/* Progress Header */
	.progress-header {
		margin-bottom: var(--space-8);
		text-align: center;
	}

	.progress-info {
		margin-bottom: var(--space-4);
	}

	.progress-header-content {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-3);
		margin-bottom: var(--space-2);
	}

	.progress-emoji {
		font-size: var(--text-3xl);
		animation: bounce 2s infinite;
	}

	@keyframes bounce {
		0%, 20%, 50%, 80%, 100% { transform: translateY(0); }
		40% { transform: translateY(-10px); }
		60% { transform: translateY(-5px); }
	}

	.progress-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-2xl);
		font-weight: 600;
		color: var(--accent);
		margin: 0;
		transform: rotate(-0.5deg);
	}

	.progress-subtitle {
		font-family: var(--font-body);
		font-size: var(--text-base);
		color: var(--muted);
		margin: 0;
		max-width: 480px;
		margin-left: auto;
		margin-right: auto;
		font-style: italic;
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
		background: linear-gradient(90deg, var(--accent) 0%, var(--accent-light) 100%);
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
		justify-content: space-between;
		align-items: center;
		font-size: var(--text-sm);
	}

	.progress-percentage {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
	}

	.time-estimate {
		font-family: var(--font-body);
		color: var(--muted);
	}

	/* Content Area */
	.content-area {
		position: relative;
		z-index: 10;
	}

	/* Journal-style States */
	.journal-style {
		background: linear-gradient(135deg, rgba(250, 250, 249, 0.9), rgba(245, 245, 244, 0.6));
		border: 1px solid rgba(28, 25, 23, 0.08);
		border-left: 3px solid var(--accent-wash);
		border-radius: var(--r-xl);
		padding: var(--space-6);
		margin-bottom: var(--space-6);
		position: relative;
		overflow: hidden;
	}

	.journal-style::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-image: 
			radial-gradient(circle at 20% 30%, rgba(194, 65, 12, 0.02) 1px, transparent 1px),
			radial-gradient(circle at 80% 70%, rgba(194, 65, 12, 0.02) 1px, transparent 1px);
		background-size: 24px 24px, 32px 32px;
		pointer-events: none;
		z-index: 0;
	}

	/* Error State */
	.error-state {
		text-align: left;
	}

	.error-header {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
		z-index: 1;
		position: relative;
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
		font-family: var(--font-body);
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	.error-actions {
		display: flex;
		justify-content: flex-start;
		gap: var(--space-3);
		z-index: 1;
		position: relative;
	}

	/* Completion State */
	.completion-state {
		text-align: left;
	}

	.completion-header {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		z-index: 1;
		position: relative;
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
		font-family: var(--font-body);
		color: var(--muted);
		margin: 0;
		font-style: italic;
	}

	/* Journal-style Buttons */
	.journal-btn {
		font-family: var(--font-body);
		font-weight: 500;
		border-radius: var(--r-lg);
		transition: all var(--duration-fast) var(--ease-out);
		position: relative;
		z-index: 1;
	}

	.journal-btn:hover {
		transform: translateY(-1px);
		box-shadow: var(--shadow-md);
	}

	/* Early Access */
	.early-access {
		margin-top: var(--space-4);
		text-align: center;
		z-index: 1;
		position: relative;
	}

	.early-access-text {
		font-family: var(--font-handwriting);
		color: var(--muted);
		margin: 0 0 var(--space-3) 0;
		font-size: var(--text-base);
		transform: rotate(-0.2deg);
		font-style: italic;
	}

	/* Debug Info */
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
		.generation-orchestrator {
			padding: var(--space-4);
		}

		.error-actions,
		.progress-meta {
			flex-direction: column;
			gap: var(--space-2);
		}
	}

	/* Reduce motion preferences */
	@media (prefers-reduced-motion: reduce) {
		.progress-fill {
			transition: none;
		}

		.progress-fill::after {
			animation: none;
			opacity: 0;
		}
	}
</style>