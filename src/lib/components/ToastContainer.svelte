<script lang="ts">
	import { toasts, removeToast } from '$lib/stores/toasts';
	import Toast from './Toast.svelte';

	export let position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' = 'top-right';
	export let maxToasts = 5; // Maximum number of toasts to show at once

	$: visibleToasts = $toasts.slice(-maxToasts); // Show latest toasts

	function handleDismiss(event: CustomEvent) {
		removeToast(event.detail.id);
	}

	$: positionClasses = getPositionClasses(position);

	function getPositionClasses(pos: string) {
		switch (pos) {
			case 'top-left':
				return 'top-left';
			case 'bottom-right':
				return 'bottom-right';
			case 'bottom-left':
				return 'bottom-left';
			case 'top-right':
			default:
				return 'top-right';
		}
	}
</script>

{#if visibleToasts.length > 0}
	<div 
		class="toast-container {positionClasses}"
		role="region"
		aria-label="Notifications"
		aria-live="polite"
	>
		{#each visibleToasts as toast (toast.id)}
			<Toast
				id={toast.id}
				type={toast.type}
				title={toast.title}
				message={toast.message || ''}
				duration={toast.duration}
				persistent={toast.persistent}
				dismissible={toast.dismissible}
				on:dismiss={handleDismiss}
			/>
		{/each}
	</div>
{/if}

<style>
	.toast-container {
		position: fixed;
		z-index: var(--z-toast);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
		pointer-events: none;
		max-width: 420px;
	}

	.toast-container :global(.toast) {
		pointer-events: auto;
	}

	/* Position variants */
	.top-right {
		top: 0;
		right: 0;
	}

	.top-left {
		top: 0;
		left: 0;
	}

	.bottom-right {
		bottom: 0;
		right: 0;
		flex-direction: column-reverse;
	}

	.bottom-left {
		bottom: 0;
		left: 0;
		flex-direction: column-reverse;
	}

	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.toast-container {
			left: 0;
			right: 0;
			max-width: none;
			padding: var(--space-3);
		}

		.top-left,
		.top-right {
			top: env(safe-area-inset-top, 0);
		}

		.bottom-left,
		.bottom-right {
			bottom: env(safe-area-inset-bottom, 0);
		}
	}

	/* Print styles */
	@media print {
		.toast-container {
			display: none;
		}
	}
</style>