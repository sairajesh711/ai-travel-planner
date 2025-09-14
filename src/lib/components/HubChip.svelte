<script lang="ts">
	export let name: string;
	export let nights: number;
	export let theme: string | undefined = undefined;
	export let days: number | undefined = undefined;
	export let isActive = false;
</script>

<div class="hub-chip" class:active={isActive}>
	<span class="hub-name">{name}</span>
	<div class="hub-details">
		<span class="hub-nights">{nights}n</span>
		{#if days && days !== nights}
			<span class="hub-days">{days}d</span>
		{/if}
	</div>
	{#if theme}
		<span class="hub-theme">{theme}</span>
	{/if}
</div>

<style>
	.hub-chip {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--surface);
		border: 1px solid rgba(28, 25, 23, 0.1);
		border-radius: var(--r-lg);
		font-size: var(--text-sm);
		transition: all var(--duration-fast) var(--ease-out);
		cursor: default;
		min-height: 40px;
	}

	.hub-chip:hover {
		background: var(--accent-wash);
		border-color: var(--accent-border);
		transform: translateY(-1px);
		box-shadow: var(--shadow-sm);
	}

	.hub-chip.active {
		background: var(--accent-wash);
		border-color: var(--accent-border);
		box-shadow: var(--shadow-sm);
	}

	.hub-name {
		font-family: var(--font-body);
		font-weight: 600;
		color: var(--ink);
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.hub-details {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.hub-nights {
		font-family: var(--font-mono);
		color: var(--accent);
		font-size: var(--text-xs);
		font-weight: 600;
		background: rgba(194, 65, 12, 0.1);
		padding: 2px var(--space-1);
		border-radius: var(--r-sm);
	}

	.hub-days {
		font-family: var(--font-mono);
		color: var(--muted);
		font-size: var(--text-xs);
		font-weight: 600;
	}

	.hub-theme {
		font-family: var(--font-body);
		color: var(--muted);
		font-size: var(--text-xs);
		font-style: italic;
		opacity: 0.8;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 80px;
	}

	/* Compact variant for smaller spaces */
	.hub-chip.compact {
		padding: var(--space-1) var(--space-2);
		min-height: 32px;
	}

	.hub-chip.compact .hub-name {
		font-size: var(--text-xs);
	}

	.hub-chip.compact .hub-theme {
		display: none;
	}

	/* Mobile responsive */
	@media (max-width: 640px) {
		.hub-chip {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-1);
			text-align: left;
		}

		.hub-details {
			align-self: flex-end;
		}

		.hub-theme {
			max-width: none;
			align-self: flex-start;
		}
	}
</style>