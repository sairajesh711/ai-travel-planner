<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { fade } from 'svelte/transition';

	const dispatch = createEventDispatcher();

	export let visible = true;

	function dismiss() {
		visible = false;
		dispatch('dismiss');
	}
</script>

{#if visible}
	<div 
		class="disclaimer-banner animate-fade-in-down"
		transition:fade={{ duration: 200 }}
		role="banner" 
		aria-label="Planning disclaimer"
		aria-live="polite"
	>
		<div class="banner-content">
			<!-- Icon -->
			<div class="banner-icon">
				<svg 
					class="icon" 
					fill="none" 
					stroke="currentColor" 
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path 
						stroke-linecap="round" 
						stroke-linejoin="round" 
						stroke-width="1.5" 
						d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" 
					/>
				</svg>
			</div>

			<!-- Content -->
			<div class="banner-text">
				<h3 class="banner-title handwriting">
					A quick note from your planner…
				</h3>
				<p class="banner-description">
					This itinerary uses AI estimates for timing, costs, and logistics. Please verify opening hours, 
					<br class="hidden sm:block" />availability, and local conditions before your trip for the smoothest experience.
				</p>
			</div>

			<!-- Dismiss Button -->
			<button
				on:click={dismiss}
				class="btn btn-ghost btn-sm banner-dismiss"
				aria-label="Dismiss disclaimer"
			>
				<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
		</div>
	</div>
{/if}

<style>
	.disclaimer-banner {
		background: var(--warning-light);
		border: 1px solid var(--warning-border);
		border-radius: var(--r-2xl);
		padding: var(--space-4);
		margin-bottom: var(--space-6);
		transition: all var(--duration-normal) var(--ease-out);
	}

	.disclaimer-banner:hover {
		background: rgba(217, 119, 6, 0.06);
		border-color: rgba(217, 119, 6, 0.25);
		box-shadow: var(--shadow-sm);
	}

	.banner-content {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
	}

	.banner-icon {
		flex-shrink: 0;
		margin-top: var(--space-1);
		color: var(--warning);
	}

	.icon {
		width: 20px;
		height: 20px;
	}

	.banner-text {
		flex: 1;
		min-width: 0;
	}

	.banner-title {
		color: #92400e;
		font-size: var(--text-base);
		margin: 0 0 var(--space-1) 0;
		line-height: var(--leading-snug);
	}

	.banner-description {
		color: #a16207;
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
		margin: 0;
		font-family: var(--font-body);
	}

	.banner-dismiss {
		flex-shrink: 0;
		color: var(--warning);
		padding: var(--space-1);
		height: auto;
		min-height: var(--space-6);
		width: auto;
		min-width: var(--space-6);
	}

	.banner-dismiss:hover {
		color: #92400e;
		background: rgba(217, 119, 6, 0.1);
	}

	.banner-dismiss:focus-visible {
		outline-color: var(--warning);
	}

	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.banner-content {
			gap: var(--space-2);
		}

		.banner-title {
			font-size: var(--text-sm);
		}

		.banner-description {
			font-size: var(--text-xs);
		}

		.banner-dismiss {
			padding: var(--space-1);
		}
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.disclaimer-banner {
			background: #fef3c7;
			border: 2px solid var(--warning);
		}

		.banner-title,
		.banner-description {
			color: #92400e;
		}

		.banner-dismiss {
			border: 1px solid var(--warning);
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.disclaimer-banner {
			transition: none;
		}
	}

	/* Print styles */
	@media print {
		.disclaimer-banner {
			background: transparent;
			border: 1px solid #000;
			color: #000;
		}

		.banner-dismiss {
			display: none;
		}
	}
</style>