<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	
	export let artwork: string | null = null;
	export let artworkAlt = 'Decorative illustration';
	export let enableParallax = false;
	export let contentWidth: 'narrow' | 'normal' | 'wide' = 'normal';
	export let verticalAlign: 'top' | 'center' | 'bottom' = 'top';
	
	let scrollY = 0;
	let innerHeight = 0;
	let mounted = false;
	
	onMount(() => {
		mounted = true;
	});
	
	$: parallaxOffset = enableParallax && mounted ? scrollY * 0.15 : 0;
	$: contentWidthClass = `content-${contentWidth}`;
	$: alignClass = `align-${verticalAlign}`;
</script>

<svelte:window bind:scrollY bind:innerHeight />

<div class="grid-shell {contentWidthClass} {alignClass}" role="main">
	<!-- Content Column -->
	<div class="content-column">
		<div class="content-wrapper">
			<slot />
		</div>
	</div>
	
	<!-- Artwork Column -->
	{#if artwork}
		<div class="artwork-column" aria-hidden="true">
			<div 
				class="artwork-wrapper"
				style="transform: translateY({parallaxOffset}px)"
			>
				<div class="artwork-container">
					<img 
						src={artwork} 
						alt={artworkAlt}
						class="artwork-image"
						loading="lazy"
						decoding="async"
					/>
					<div class="artwork-fade"></div>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.grid-shell {
		display: grid;
		grid-template-columns: 1fr;
		min-height: 100vh;
		position: relative;
		background: var(--paper);
		overflow-x: hidden;
	}
	
	/* Desktop layout */
	@media (min-width: 1024px) {
		.grid-shell {
			grid-template-columns: 1fr 1fr;
			gap: var(--space-8);
		}
		
		.grid-shell.content-narrow {
			grid-template-columns: 45% 55%;
		}
		
		.grid-shell.content-normal {
			grid-template-columns: 50% 50%;
		}
		
		.grid-shell.content-wide {
			grid-template-columns: 60% 40%;
		}
	}
	
	/* Content Column */
	.content-column {
		position: relative;
		z-index: var(--z-base);
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
	}
	
	.content-wrapper {
		flex: 1;
		max-width: var(--max-width-content);
		margin: 0 auto;
		width: 100%;
	}
	
	/* Vertical alignment */
	.align-center .content-column {
		justify-content: center;
	}
	
	.align-bottom .content-column {
		justify-content: flex-end;
	}
	
	/* Desktop content padding */
	@media (min-width: 1024px) {
		.content-column {
			padding: var(--space-8) var(--space-12);
		}
		
		.content-wrapper {
			max-width: none;
		}
	}
	
	/* Artwork Column */
	.artwork-column {
		position: relative;
		display: none;
		pointer-events: none;
		user-select: none;
	}
	
	@media (min-width: 1024px) {
		.artwork-column {
			display: block;
		}
	}
	
	.artwork-wrapper {
		position: sticky;
		top: 0;
		height: 100vh;
		overflow: hidden;
	}
	
	.artwork-container {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	
	.artwork-image {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center left;
		filter: grayscale(100%) contrast(1.1);
		opacity: 0.6;
		transition: opacity var(--duration-slow) var(--ease-out);
	}
	
	/* Fade gradient overlay */
	.artwork-fade {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			to right,
			transparent 0%,
			rgba(250, 250, 249, 0.1) 20%,
			rgba(250, 250, 249, 0.7) 70%,
			var(--paper) 100%
		);
		pointer-events: none;
	}
	
	/* Mobile: artwork as background */
	@media (max-width: 1023px) {
		.grid-shell::before {
			content: '';
			position: fixed;
			top: 0;
			right: 0;
			width: 60%;
			height: 100vh;
			background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="dots" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="%23d1d5db" opacity="0.3"/></pattern></defs><rect width="100" height="100" fill="url(%23dots)"/></svg>');
			opacity: 0.3;
			z-index: -1;
			pointer-events: none;
		}
	}
	
	/* High contrast mode adjustments */
	@media (prefers-contrast: high) {
		.artwork-image {
			filter: grayscale(100%) contrast(1.3);
			opacity: 0.8;
		}
		
		.artwork-fade {
			background: linear-gradient(
				to right,
				transparent 0%,
				rgba(250, 250, 249, 0.2) 20%,
				rgba(250, 250, 249, 0.8) 70%,
				var(--paper) 100%
			);
		}
	}
	
	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.artwork-image {
			transition: none;
		}
		
		.artwork-wrapper {
			/* Disable parallax transform via CSS when reduce motion is preferred */
			transform: none !important;
		}
	}
	
	/* Print styles */
	@media print {
		.artwork-column {
			display: none;
		}
		
		.grid-shell {
			grid-template-columns: 1fr;
			min-height: auto;
		}
		
		.content-column {
			padding: 0;
		}
	}
</style>