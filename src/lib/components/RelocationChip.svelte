<script lang="ts">
	export let from: string;
	export let to: string;
	export let mode: { icon: string, label: string };
	export let time: string;
	export let day: number | undefined = undefined;
</script>

<div class="relocation-chip">
	<div class="relocation-route">
		<span class="relocation-from">{from}</span>
		<svg viewBox="0 0 24 24" class="relocation-arrow" aria-hidden="true">
			<path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" fill="none" stroke-width="2"/>
		</svg>
		<span class="relocation-to">{to}</span>
	</div>
	<div class="relocation-details">
		<span class="relocation-mode">{mode.icon} {mode.label}</span>
		<span class="relocation-time">{time}</span>
		{#if day}
			<span class="relocation-day">Day {day}</span>
		{/if}
	</div>
</div>

<style>
	.relocation-chip {
		background: var(--accent-wash);
		border: 1px solid var(--accent-border);
		border-radius: var(--r-lg);
		padding: var(--space-3);
		display: flex;
		align-items: center;
		justify-content: space-between;
		transition: all var(--duration-fast) var(--ease-out);
		min-height: 60px;
	}

	.relocation-chip:hover {
		background: rgba(194, 65, 12, 0.08);
		transform: translateY(-1px);
		box-shadow: var(--shadow-sm);
	}

	.relocation-route {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex: 1;
		min-width: 0;
	}

	.relocation-from,
	.relocation-to {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--accent);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.relocation-arrow {
		width: 16px;
		height: 16px;
		color: var(--muted);
		flex-shrink: 0;
	}

	.relocation-details {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-shrink: 0;
	}

	.relocation-mode {
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--ink);
		background: var(--paper);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-sm);
		border: 1px solid rgba(28, 25, 23, 0.1);
		white-space: nowrap;
	}

	.relocation-time {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--muted);
		font-weight: 600;
	}

	.relocation-day {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--accent);
		font-weight: 600;
		background: var(--accent-wash);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--r-sm);
	}

	/* Mobile responsive */
	@media (max-width: 640px) {
		.relocation-chip {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
			min-height: auto;
		}

		.relocation-route {
			align-self: center;
		}

		.relocation-details {
			align-self: center;
			gap: var(--space-2);
		}
	}
</style>