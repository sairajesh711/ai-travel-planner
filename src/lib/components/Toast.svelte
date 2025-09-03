<script lang="ts">
	import { createEventDispatcher, onMount } from 'svelte';
	import { fly } from 'svelte/transition';

	export let id: string;
	export let type: 'success' | 'error' | 'info' | 'warning' = 'info';
	export let title: string;
	export let message: string = '';
	export let duration = 5000; // Auto-dismiss after 5 seconds
	export let dismissible = true;
	export let persistent = false; // If true, won't auto-dismiss

	const dispatch = createEventDispatcher();

	let timeoutId: number | null = null;

	function dismiss() {
		dispatch('dismiss', { id });
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			dismiss();
		}
	}

	onMount(() => {
		// Auto-dismiss unless persistent
		if (!persistent && duration > 0) {
			timeoutId = window.setTimeout(() => {
				dismiss();
			}, duration);
		}

		// Cleanup timeout on component destroy
		return () => {
			if (timeoutId) {
				clearTimeout(timeoutId);
			}
		};
	});

	$: icon = getIcon(type);
	$: colorClasses = getColorClasses(type);

	function getIcon(toastType: string) {
		switch (toastType) {
			case 'success':
				return '✓';
			case 'error':
				return '⚠';
			case 'warning':
				return '!';
			case 'info':
			default:
				return 'ℹ';
		}
	}

	function getColorClasses(toastType: string) {
		switch (toastType) {
			case 'success':
				return 'toast-success';
			case 'error':
				return 'toast-error';
			case 'warning':
				return 'toast-warning';
			case 'info':
			default:
				return 'toast-info';
		}
	}
</script>

<div
	class="toast {colorClasses}"
	role="alert"
	aria-live="polite"
	aria-labelledby="toast-title-{id}"
	aria-describedby={message ? `toast-message-${id}` : undefined}
	in:fly={{ x: 300, duration: 300 }}
	out:fly={{ x: 300, duration: 200 }}
	on:keydown={handleKeydown}
	tabindex={dismissible ? 0 : -1}
>
	<div class="toast-content">
		<!-- Icon -->
		<div class="toast-icon" aria-hidden="true">
			<span class="icon-symbol">{icon}</span>
		</div>

		<!-- Text Content -->
		<div class="toast-text">
			<div id="toast-title-{id}" class="toast-title">
				{title}
			</div>
			{#if message}
				<div id="toast-message-{id}" class="toast-message">
					{message}
				</div>
			{/if}
		</div>

		<!-- Dismiss Button -->
		{#if dismissible}
			<button
				class="toast-dismiss btn btn-ghost btn-sm"
				on:click={dismiss}
				aria-label="Dismiss notification"
				tabindex="0"
			>
				<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
		{/if}
	</div>

	<!-- Progress bar for auto-dismiss -->
	{#if !persistent && duration > 0}
		<div class="toast-progress">
			<div class="progress-bar" style="animation-duration: {duration}ms"></div>
		</div>
	{/if}
</div>

<style>
	.toast {
		position: relative;
		max-width: 400px;
		background: var(--paper);
		border-radius: var(--r-lg);
		box-shadow: var(--shadow-lg);
		overflow: hidden;
		border-left: 4px solid var(--toast-color);
		transition: all var(--duration-fast) var(--ease-out);
	}

	.toast:hover {
		transform: translateY(-1px);
		box-shadow: var(--shadow-xl);
	}

	.toast:focus-visible {
		outline: 2px solid var(--toast-color);
		outline-offset: 2px;
	}

	.toast-content {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-4);
	}

	.toast-icon {
		flex-shrink: 0;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--toast-color);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: 2px;
	}

	.icon-symbol {
		color: var(--paper);
		font-weight: bold;
		font-size: var(--text-sm);
		line-height: 1;
	}

	.toast-text {
		flex: 1;
		min-width: 0;
	}

	.toast-title {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--ink);
		margin: 0;
		line-height: var(--leading-tight);
	}

	.toast-message {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--muted);
		margin: var(--space-1) 0 0 0;
		line-height: var(--leading-relaxed);
	}

	.toast-dismiss {
		flex-shrink: 0;
		color: var(--muted);
		padding: var(--space-1);
		height: auto;
		width: auto;
		min-height: 24px;
		min-width: 24px;
	}

	.toast-dismiss:hover {
		color: var(--ink);
		background: var(--surface-hover);
	}

	/* Progress bar */
	.toast-progress {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		height: 2px;
		background: rgba(var(--toast-color-rgb), 0.2);
	}

	.progress-bar {
		height: 100%;
		background: var(--toast-color);
		animation: shrink-progress linear;
		transform-origin: left;
	}

	@keyframes shrink-progress {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0);
		}
	}

	/* Toast variants */
	.toast-success {
		--toast-color: var(--success);
		--toast-color-rgb: 5, 150, 105;
	}

	.toast-error {
		--toast-color: var(--danger);
		--toast-color-rgb: 220, 38, 38;
	}

	.toast-warning {
		--toast-color: var(--warning);
		--toast-color-rgb: 217, 119, 6;
	}

	.toast-info {
		--toast-color: var(--info);
		--toast-color-rgb: 37, 99, 235;
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.toast {
			border-left-width: 6px;
			border: 1px solid var(--toast-color);
		}

		.toast-icon {
			border: 2px solid var(--paper);
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.toast {
			transition: none;
		}

		.toast:hover {
			transform: none;
		}

		.progress-bar {
			animation: none;
			transform: scaleX(0);
		}
	}

	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.toast {
			max-width: calc(100vw - var(--space-8));
		}

		.toast-content {
			padding: var(--space-3);
			gap: var(--space-2);
		}

		.toast-title {
			font-size: var(--text-xs);
		}

		.toast-message {
			font-size: 10px;
		}
	}

	/* Print styles */
	@media print {
		.toast {
			background: transparent;
			border: 1px solid #000;
			box-shadow: none;
		}

		.toast-dismiss,
		.toast-progress {
			display: none;
		}
	}
</style>