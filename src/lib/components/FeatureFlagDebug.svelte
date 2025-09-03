<script lang="ts">
	import { FeatureFlags } from '$lib/utils/feature-flags';
	import { dev } from '$app/environment';

	// Only show in development
	$: showDebug = dev;

	let flags = {
		ATLAS_UI_HYBRID: FeatureFlags.isEnabled('ATLAS_UI_HYBRID'),
		HP_UI_PATTERN_BADGES: FeatureFlags.isEnabled('HP_UI_PATTERN_BADGES'),
		HP_UI_BUDGET_STRUCT: FeatureFlags.isEnabled('HP_UI_BUDGET_STRUCT'),
		HP_UI_ALT_BUTTON: FeatureFlags.isEnabled('HP_UI_ALT_BUTTON'),
	};

	function toggleFlag(flagName: string, enabled: boolean) {
		if (enabled) {
			FeatureFlags.enable(flagName);
		} else {
			FeatureFlags.disable(flagName);
		}
		
		// Update local state
		flags[flagName] = enabled;
		
		// Force page reload to see changes
		setTimeout(() => window.location.reload(), 100);
	}

	function enableHybridMode() {
		FeatureFlags.enable('ATLAS_UI_HYBRID');
		FeatureFlags.enable('HP_UI_PATTERN_BADGES');
		FeatureFlags.enable('HP_UI_BUDGET_STRUCT');
		setTimeout(() => window.location.reload(), 100);
	}
</script>

{#if showDebug}
	<div class="feature-debug">
		<details>
			<summary>🧪 Feature Flags (Dev Only)</summary>
			
			<div class="flag-controls">
				<button class="quick-enable" on:click={enableHybridMode}>
					🚀 Enable Hybrid Powerhouse
				</button>
				
				<div class="flag-list">
					{#each Object.entries(flags) as [flagName, enabled]}
						<label class="flag-item">
							<input 
								type="checkbox" 
								checked={enabled}
								on:change={(e) => toggleFlag(flagName, e.target.checked)}
							/>
							<span class="flag-name">{flagName}</span>
						</label>
					{/each}
				</div>
			</div>
		</details>
	</div>
{/if}

<style>
	.feature-debug {
		position: fixed;
		bottom: 16px;
		right: 16px;
		background: rgba(0, 0, 0, 0.9);
		color: white;
		padding: 8px;
		border-radius: 8px;
		font-size: 12px;
		z-index: 9999;
		min-width: 200px;
	}

	.feature-debug summary {
		cursor: pointer;
		padding: 4px;
		user-select: none;
	}

	.flag-controls {
		margin-top: 8px;
	}

	.quick-enable {
		background: #3b82f6;
		color: white;
		border: none;
		padding: 6px 12px;
		border-radius: 4px;
		cursor: pointer;
		font-size: 11px;
		margin-bottom: 8px;
		width: 100%;
	}

	.quick-enable:hover {
		background: #2563eb;
	}

	.flag-list {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.flag-item {
		display: flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
		padding: 2px;
	}

	.flag-item input {
		margin: 0;
	}

	.flag-name {
		font-size: 10px;
		font-family: monospace;
	}
</style>