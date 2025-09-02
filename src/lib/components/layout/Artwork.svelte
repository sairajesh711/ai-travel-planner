<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	
	export let src: string;
	export let alt = 'Decorative illustration';
	export let enableParallax = false;
	export let intensity = 0.15; // Parallax intensity
	export let position: 'center' | 'top' | 'bottom' = 'center';
	export let fadeDirection: 'left' | 'right' | 'both' | 'none' = 'left';
	export let opacity = 0.6;
	
	let scrollY = 0;
	let innerHeight = 0;
	let mounted = false;
	let artworkElement: HTMLElement;
	
	onMount(() => {
		mounted = true;
	});
	
	$: parallaxOffset = enableParallax && mounted ? scrollY * intensity : 0;
	$: positionClass = `position-${position}`;
	$: fadeClass = `fade-${fadeDirection}`;
</script>

<svelte:window bind:scrollY bind:innerHeight />

<div 
	bind:this={artworkElement}
	class="artwork {positionClass} {fadeClass}"
	aria-hidden="true"
	role="img"
	aria-label={alt}
>
	<div 
		class="artwork-inner"
		style="transform: translateY({parallaxOffset}px)"
	>
		<img 
			{src} 
			{alt}
			class="artwork-image"
			style="opacity: {opacity}"
			loading="lazy"
			decoding="async"
		/>
		
		{#if fadeDirection !== 'none'}
			<div class="fade-overlay"></div>
		{/if}
	</div>
</div>

<style>
	.artwork {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		pointer-events: none;
		user-select: none;
	}
	
	.artwork-inner {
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
		filter: grayscale(100%) contrast(1.1) brightness(0.95);
		transition: 
			opacity var(--duration-slow) var(--ease-out),
			filter var(--duration-slow) var(--ease-out);
	}
	
	/* Position variations */
	.position-top .artwork-image {
		object-position: center top;
	}
	
	.position-center .artwork-image {
		object-position: center center;
	}
	
	.position-bottom .artwork-image {
		object-position: center bottom;
	}
	
	/* Fade overlays */
	.fade-overlay {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	
	.fade-left .fade-overlay {
		background: linear-gradient(
			to right,
			transparent 0%,
			rgba(250, 250, 249, 0.1) 20%,
			rgba(250, 250, 249, 0.7) 70%,
			var(--paper) 100%
		);
	}
	
	.fade-right .fade-overlay {
		background: linear-gradient(
			to left,
			transparent 0%,
			rgba(250, 250, 249, 0.1) 20%,
			rgba(250, 250, 249, 0.7) 70%,
			var(--paper) 100%
		);
	}
	
	.fade-both .fade-overlay {
		background: 
			linear-gradient(
				to right,
				var(--paper) 0%,
				transparent 20%,
				transparent 80%,
				var(--paper) 100%
			),
			linear-gradient(
				to bottom,
				rgba(250, 250, 249, 0.3) 0%,
				transparent 30%,
				transparent 70%,
				rgba(250, 250, 249, 0.3) 100%
			);
	}
	
	/* Interactive states */
	.artwork:hover .artwork-image {
		filter: grayscale(90%) contrast(1.2) brightness(1);
		opacity: 0.8;
	}
	
	/* Responsive behavior */
	@media (max-width: 1023px) {
		.artwork {
			position: absolute;
			top: 0;
			right: 0;
			width: 60%;
			height: 100vh;
			z-index: -1;
		}
		
		.artwork-image {
			opacity: 0.3 !important;
		}
		
		.fade-overlay {
			background: linear-gradient(
				to right,
				transparent 0%,
				rgba(250, 250, 249, 0.5) 40%,
				var(--paper) 80%
			) !important;
		}
	}
	
	/* High contrast mode */
	@media (prefers-contrast: high) {
		.artwork-image {
			filter: grayscale(100%) contrast(1.4) brightness(0.9);
		}
		
		.fade-left .fade-overlay {
			background: linear-gradient(
				to right,
				transparent 0%,
				rgba(250, 250, 249, 0.3) 10%,
				rgba(250, 250, 249, 0.8) 60%,
				var(--paper) 90%
			);
		}
	}
	
	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.artwork-inner {
			transform: none !important;
		}
		
		.artwork-image {
			transition: none;
		}
		
		.artwork:hover .artwork-image {
			filter: grayscale(100%) contrast(1.1) brightness(0.95);
			opacity: 0.6;
		}
	}
	
	/* Print styles */
	@media print {
		.artwork {
			display: none;
		}
	}
	
	/* Dark mode preparation */
	@media (prefers-color-scheme: dark) {
		/* Future implementation */
		.artwork-image {
			filter: grayscale(100%) contrast(0.9) brightness(0.7) invert(1);
		}
	}
</style>