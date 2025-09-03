<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { createEventDispatcher, onDestroy } from 'svelte';

	const dispatch = createEventDispatcher();

	/** Public API */
	export let visible = false;
	export let title = 'Preparing your itinerary…';
	export let backendState: 'idle' | 'queued' | 'running' | 'done' | 'error' = 'idle';

	/** Timing & pacing configuration */
	export let totalMs = 180000; // 3 minutes - realistic backend timing
	export let holdCap = 96; // Max progress while backend is running
	export let finishMs = 1500; // Final flourish duration

	// Stage configuration - can be customized per use case
	export let stageFractions = [0.15, 0.20, 0.25, 0.20, 0.15, 0.05];
	export let stageAnchors = [0, 18, 38, 58, 78, 92];
	export let stages = [
		{
			title: 'Consulting the Atlas…',
			subtitle: 'Laying out the maps for your destination.'
		},
		{
			title: 'Finding the Hidden Gems…',
			subtitle: 'Scanning for festivals and secret viewpoints.'
		},
		{
			title: 'Plotting Your Journey…',
			subtitle: 'Sketching the most delightful routes.'
		},
		{
			title: 'Chatting with the Locals (Figuratively!)…',
			subtitle: 'Choosing cafés, culture and cozy corners.'
		},
		{
			title: 'Balancing the Budget…',
			subtitle: 'Making sure the numbers add up.'
		},
		{
			title: 'Adding the Finishing Touches…',
			subtitle: 'Your adventure is almost ready!'
		}
	];

	/** Internal state */
	let raf = 0;
	let startTs = 0;
	let finishStart = 0;
	let finishing = false;
	let progress = 0;
	let baseProgress = 0;
	let stage = 0;

	// Precompute durations & cumulative sums
	const durations = (() => {
		const t = totalMs;
		return stageFractions.map((f) => Math.max(300, Math.round(f * t)));
	})();
	
	const cumulative = (() => {
		const arr = [0];
		for (const d of durations) arr.push(arr[arr.length - 1] + d);
		return arr;
	})();

	function lerp(a: number, b: number, t: number) {
		return a + (b - a) * t;
	}

	function computeBaseProgress(elapsed: number) {
		// Identify active stage
		let i = 0;
		for (let s = 0; s < durations.length; s++) {
			if (elapsed < cumulative[s + 1]) {
				i = s;
				break;
			}
			i = s;
		}
		stage = i;

		// Calculate progress within current stage
		const segStart = cumulative[i];
		const segEnd = cumulative[i + 1];
		const segDur = Math.max(1, segEnd - segStart);
		const segT = Math.min(1, Math.max(0, (elapsed - segStart) / segDur));

		const nextAnchor = i + 1 < stageAnchors.length 
			? stageAnchors[i + 1] 
			: stageAnchors[stageAnchors.length - 1];

		// Cap progress while backend is still running
		const targetAnchor = i === stageAnchors.length - 1 && backendState !== 'done'
			? Math.min(holdCap, nextAnchor)
			: Math.min(nextAnchor, holdCap);

		const from = stageAnchors[i] ?? 0;
		const newProgress = lerp(from, targetAnchor, segT);
		
		// Ensure monotonic progress
		return Math.max(baseProgress, newProgress);
	}

	function loop(ts: number) {
		if (!startTs) startTs = ts;

		if (!finishing) {
			const elapsed = ts - startTs;
			baseProgress = computeBaseProgress(elapsed);
			const newProgress = backendState === 'done' 
				? baseProgress 
				: Math.min(baseProgress, holdCap);
			progress = Math.max(progress, newProgress);
		} else {
			// Final flourish: 96→100%
			const t = Math.min(1, (ts - finishStart) / finishMs);
			const eased = cubicOut(t);
			progress = lerp(progress, 100, eased);
			
			if (t >= 1) {
				progress = 100;
				dispatch('finish');
				stop();
				return;
			}
		}

		raf = requestAnimationFrame(loop);
	}

	function start() {
		stop();
		startTs = 0;
		finishStart = 0;
		finishing = false;
		progress = 0;
		baseProgress = 0;
		raf = requestAnimationFrame(loop);
	}

	function stop() {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	}

	// Lifecycle management
	$: if (visible) start();
	$: if (!visible) stop();

	// Handle backend completion
	$: if (visible && backendState === 'done' && !finishing) {
		finishing = true;
		finishStart = performance.now();
		progress = Math.max(progress, Math.min(baseProgress, holdCap));
	}

	onDestroy(stop);

	$: currentStage = stages[stage] || stages[stages.length - 1];
</script>

{#if visible}
	<div 
		class="loading-overlay"
		role="dialog" 
		aria-modal="true"
		aria-labelledby="loading-title"
		aria-describedby="loading-description"
		aria-live="polite"
	>
		<div class="loading-backdrop"></div>
		
		<div class="loading-content animate-scale-in">
			<div class="loading-header">
				<h2 id="loading-title" class="loading-title">{title}</h2>
				
				<div class="loading-stage">
					<p id="loading-description" class="stage-title">
						{currentStage.title}
					</p>
					<p class="stage-subtitle handwriting">
						{currentStage.subtitle}
					</p>
				</div>
			</div>

			<div class="progress-section">
				<div class="progress-track">
					<div 
						class="progress-fill"
						style="--progress: {progress}%"
						aria-hidden="true"
					></div>
				</div>
				
				<div class="progress-text">
					<span class="progress-percentage">{Math.round(progress)}%</span>
					<span class="progress-label">complete</span>
				</div>
			</div>
			
			<!-- Escape hint -->
			<div class="loading-hint">
				<span class="text-muted text-xs">
					Press <kbd class="kbd">Esc</kbd> to cancel
				</span>
			</div>
		</div>
	</div>
{/if}

<svelte:window on:keydown={(e) => {
	if (e.key === 'Escape' && visible) {
		dispatch('cancel');
	}
}} />

<style>
	.loading-overlay {
		position: fixed;
		inset: 0;
		z-index: var(--z-modal);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-4);
	}

	.loading-backdrop {
		position: absolute;
		inset: 0;
		background: rgba(28, 25, 23, 0.25);
		backdrop-filter: blur(2px);
	}

	.loading-content {
		position: relative;
		width: 100%;
		max-width: 560px;
		background: var(--paper);
		border: 1px solid rgba(28, 25, 23, 0.1);
		border-radius: var(--r-2xl);
		box-shadow: var(--shadow-xl);
		padding: var(--space-8);
		z-index: 1;
	}

	.loading-header {
		margin-bottom: var(--space-6);
	}

	.loading-title {
		font-family: var(--font-heading);
		font-size: var(--text-2xl);
		font-weight: 600;
		color: var(--ink);
		margin: 0 0 var(--space-4) 0;
		line-height: var(--leading-tight);
	}

	.loading-stage {
		margin-top: var(--space-3);
	}

	.stage-title {
		font-family: var(--font-heading);
		font-size: var(--text-base);
		font-weight: 500;
		color: var(--accent);
		margin: 0 0 var(--space-1) 0;
	}

	.stage-subtitle {
		font-size: var(--text-sm);
		color: var(--muted);
		margin: 0;
		line-height: var(--leading-relaxed);
	}

	.progress-section {
		margin-bottom: var(--space-4);
	}

	.progress-track {
		height: 12px;
		width: 100%;
		background: var(--surface);
		border-radius: var(--r-full);
		overflow: hidden;
		position: relative;
	}

	.progress-fill {
		height: 100%;
		width: var(--progress);
		background: linear-gradient(
			90deg,
			var(--accent) 0%,
			var(--accent-light) 100%
		);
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
		background: linear-gradient(
			90deg,
			transparent 0%,
			rgba(255, 255, 255, 0.3) 100%
		);
		animation: shimmer 2s ease-in-out infinite;
	}

	.progress-text {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-2);
	}

	.progress-percentage {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent);
	}

	.progress-label {
		font-size: var(--text-xs);
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.loading-hint {
		text-align: center;
		margin-top: var(--space-2);
	}

	.kbd {
		display: inline-block;
		padding: 1px 4px;
		background: var(--surface);
		border: 1px solid rgba(28, 25, 23, 0.2);
		border-radius: var(--r-sm);
		font-family: var(--font-mono);
		font-size: 10px;
		line-height: 1;
	}

	@keyframes shimmer {
		0%, 100% {
			opacity: 0;
		}
		50% {
			opacity: 1;
		}
	}

	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.loading-content {
			padding: var(--space-6);
			margin: var(--space-4);
		}
		
		.loading-title {
			font-size: var(--text-xl);
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.progress-fill {
			transition: none;
		}
		
		.progress-fill::after {
			animation: none;
			opacity: 0;
		}
	}

	/* High contrast */
	@media (prefers-contrast: high) {
		.loading-content {
			border: 2px solid var(--accent);
		}
		
		.progress-track {
			background: #f1f5f9;
			border: 1px solid var(--accent);
		}
		
		.progress-fill {
			background: var(--accent);
		}
	}

	/* Print styles */
	@media print {
		.loading-overlay {
			display: none;
		}
	}
</style>