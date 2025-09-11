<script lang="ts">
	import type { StreamingState } from '$lib/types';

	export let streamingState: StreamingState;
	export let showStepper = false;

	// Dynamic progress messages based on stage and progress
	$: progressMessage = getProgressMessage(streamingState.stage, streamingState.progress);
	
	// Path-aware stepper
	$: isPathB = streamingState.generationPath === 'ai_strategic' || streamingState.skeleton;
	$: steps = isPathB
		? ['Analyzing', 'Building structure', 'Drafting details', 'Finalizing']
		: ['Analyzing', 'Drafting', 'Finishing'];
	
	$: activeStepIndex = getActiveStepIndex(streamingState.stage, isPathB);

	function getProgressMessage(stage: string, progress: number): string {
		if (progress < 20) return '🎯 Analyzing your perfect trip...';
		if (progress < 40) return '🗺️ Mapping out the best route...';
		if (progress < 60) return '✨ Finding hidden gems...';
		if (progress < 80) return '🎨 Crafting your detailed plans...';
		if (progress >= 88) return '🎉 Almost finished! Final touches being added...';
		return '🎉 Putting on the finishing touches...';
	}

	function getActiveStepIndex(stage: string, isPathB: boolean): number {
		if (isPathB) {
			if (stage === 'analyzing') return 0;
			if (stage === 'skeleton_ready') return 1;
			if (stage === 'generating' || stage === 'heartbeat') return 2;
			if (stage === 'complete') return 3;
			return 0;
		} else {
			if (stage === 'analyzing' || stage === 'anticipation') return 0;
			if (stage === 'generating') return 1;
			if (stage === 'complete') return 2;
			return 0;
		}
	}
</script>

<div class="progress-container">
	<!-- Optional Stepper -->
	{#if showStepper}
		<div class="stepper" role="progressbar" aria-valuenow={activeStepIndex + 1} aria-valuemax={steps.length}>
			{#each steps as label, i}
				<div class="step" class:active={i <= activeStepIndex} aria-current={i === activeStepIndex ? 'step' : undefined}>
					{label}
				</div>
			{/each}
		</div>
	{/if}

	<!-- Progress Header -->
	<div class="progress-header">
		<h2 class="progress-title">
			{streamingState.message}
		</h2>
	</div>

	<!-- Progress Bar -->
	<div class="progress-bar">
		<div 
			class="progress-fill" 
			style="--progress: {streamingState.progress}%"
			role="progressbar"
			aria-valuenow={streamingState.progress}
			aria-valuemin="0"
			aria-valuemax="100"
		></div>
	</div>

	<!-- Progress Meta -->
	<div class="progress-meta">
		<span class="progress-percentage">{Math.round(streamingState.progress)}%</span>
		<span class="progress-encouragement">
			{progressMessage}
		</span>
	</div>
</div>

<style>
	.progress-container {
		max-width: 700px;
		margin: 0 auto;
		text-align: center;
	}

	.stepper {
		display: flex;
		justify-content: center;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
		flex-wrap: wrap;
	}

	.step {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--r-full);
		background: rgba(194, 65, 12, 0.1);
		color: var(--muted);
		font-size: var(--text-sm);
		font-weight: 500;
		transition: all var(--duration-fast) ease;
	}

	.step.active {
		background: var(--accent);
		color: white;
	}

	.progress-header {
		margin-bottom: var(--space-4);
	}

	.progress-title {
		font-family: var(--font-handwriting);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--accent);
		margin: 0;
		transform: rotate(-0.5deg);
	}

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
		justify-content: space-between;
		align-items: center;
		font-size: var(--text-sm);
	}

	.progress-percentage {
		font-family: var(--font-mono);
		font-weight: 600;
		color: var(--accent);
	}

	.progress-encouragement {
		font-family: var(--font-handwriting);
		color: var(--muted);
		font-style: italic;
		transform: rotate(-0.3deg);
		animation: encouragementFade 3s ease-in-out infinite;
	}

	@keyframes encouragementFade {
		0%, 100% { opacity: 0.8; }
		50% { opacity: 1; }
	}

	@media (max-width: 640px) {
		.progress-meta {
			flex-direction: column;
			gap: var(--space-2);
		}
		
		.stepper {
			gap: var(--space-2);
		}
		
		.step {
			font-size: var(--text-xs);
			padding: var(--space-1) var(--space-2);
		}
	}
</style>