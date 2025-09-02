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
		class="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6"
		transition:fade={{ duration: 200 }}
		role="banner" 
		aria-label="Planning disclaimer"
	>
		<div class="flex items-start gap-3">
			<!-- Icon -->
			<div class="flex-shrink-0 mt-0.5">
				<svg 
					class="w-5 h-5 text-amber-600" 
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
			<div class="flex-grow">
				<h3 class="font-heading text-amber-900 font-semibold text-base mb-1">
					A quick note from your planner…
				</h3>
				<p class="text-amber-800 text-sm leading-relaxed">
					This itinerary uses AI estimates for timing, costs, and logistics. Please verify opening hours, 
					<br class="hidden sm:block" />availability, and local conditions before your trip for the smoothest experience.
				</p>
			</div>

			<!-- Dismiss Button -->
			<button
				on:click={dismiss}
				class="flex-shrink-0 p-1 text-amber-600 hover:text-amber-800 rounded-lg hover:bg-amber-100 transition-colors"
				aria-label="Dismiss disclaimer"
			>
				<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
		</div>
	</div>
{/if}