<script lang="ts">
	export let rationale: string;
	export let pattern: string | undefined = undefined;
	export let isOpen = false;
	export let title = "Why this structure?";
</script>

<details class="structure-explainer" bind:open={isOpen}>
	<summary class="explainer-trigger">
		<span class="explainer-title">{title}</span>
		{#if pattern}
			<span class="explainer-pattern">({pattern})</span>
		{/if}
		<svg class="expand-icon" viewBox="0 0 24 24" aria-hidden="true">
			<path d="M19 9l-7 7-7-7" stroke="currentColor" fill="none" stroke-width="2"/>
		</svg>
	</summary>
	
	<div class="explainer-content">
		<p class="rationale-text">{rationale}</p>
		
		{#if pattern}
			<div class="pattern-info">
				<div class="pattern-badge">
					<svg viewBox="0 0 24 24" class="pattern-icon" aria-hidden="true">
						{#if pattern === 'single_base'}
							<!-- Home icon for single base -->
							<path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m0 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1h3a1 1 0 001-1V10" stroke="currentColor" fill="none" stroke-width="2"/>
						{:else if pattern === 'multi_hub'}
							<!-- Network icon for multi-hub -->
							<path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" stroke="currentColor" fill="none" stroke-width="2"/>
						{:else}
							<!-- Route icon for linear -->
							<path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" stroke="currentColor" fill="none" stroke-width="2"/>
						{/if}
					</svg>
					<span class="pattern-label">{pattern.replace('_', ' ')}</span>
				</div>
			</div>
		{/if}
	</div>
</details>

<style>
	.structure-explainer {
		margin: var(--space-3) 0;
		border: 1px solid var(--accent-border);
		border-radius: var(--r-lg);
		background: var(--accent-wash);
		overflow: hidden;
		transition: all var(--duration-fast) var(--ease-out);
	}

	.structure-explainer[open] {
		background: rgba(194, 65, 12, 0.08);
		border-color: var(--accent);
	}

	.explainer-trigger {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--space-4);
		cursor: pointer;
		list-style: none;
		user-select: none;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent);
		background: transparent;
		transition: all var(--duration-fast) var(--ease-out);
	}

	.explainer-trigger::-webkit-details-marker {
		display: none;
	}

	.explainer-trigger:hover {
		background: rgba(194, 65, 12, 0.05);
		color: var(--accent-dark);
	}

	.explainer-title {
		flex: 1;
	}

	.explainer-pattern {
		font-size: var(--text-xs);
		color: var(--muted);
		font-weight: 500;
		margin-left: var(--space-2);
	}

	.expand-icon {
		width: 16px;
		height: 16px;
		transition: transform var(--duration-fast) var(--ease-out);
		flex-shrink: 0;
		margin-left: var(--space-2);
	}

	.structure-explainer[open] .expand-icon {
		transform: rotate(180deg);
	}

	.explainer-content {
		padding: 0 var(--space-4) var(--space-4);
		animation: slideDown var(--duration-normal) var(--ease-out);
	}

	@keyframes slideDown {
		from {
			opacity: 0;
			transform: translateY(-10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.rationale-text {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--muted);
		line-height: 1.5;
		margin: 0 0 var(--space-3) 0;
		padding-left: var(--space-3);
		border-left: 2px solid var(--accent-wash);
		font-style: italic;
	}

	.pattern-info {
		margin-top: var(--space-3);
	}

	.pattern-badge {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--paper);
		border: 1px solid rgba(28, 25, 23, 0.1);
		border-radius: var(--r-full);
		font-size: var(--text-xs);
		color: var(--accent);
	}

	.pattern-icon {
		width: 14px;
		height: 14px;
	}

	.pattern-label {
		font-family: var(--font-body);
		font-weight: 600;
		text-transform: capitalize;
	}

	/* Mobile responsive */
	@media (max-width: 640px) {
		.explainer-trigger {
			padding: var(--space-3);
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}

		.explainer-pattern {
			margin-left: 0;
		}

		.expand-icon {
			position: absolute;
			right: var(--space-3);
			top: var(--space-3);
			margin-left: 0;
		}

		.explainer-content {
			padding: 0 var(--space-3) var(--space-3);
		}
	}

	/* Reduce motion preferences */
	@media (prefers-reduced-motion: reduce) {
		.explainer-content {
			animation: none;
		}

		.expand-icon {
			transition: none;
		}
	}
</style>