<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { itinerary } from '$lib/stores';
	import { debugLog } from '$lib/utils/logger';
	import type { ItineraryResponse } from '$lib/types';
	import { showError } from '$lib/stores/toasts';

	// Get the shared ID from the URL parameter
	$: sharedId = $page.params.id;

	let loading = true;
	let error: string | null = null;
	let shareMetadata: { created_at: string; expires_at: string } | null = null;

	onMount(async () => {
		if (!sharedId) {
			error = 'Invalid share link';
			loading = false;
			return;
		}

		try {
			debugLog.ui('🔗 Loading shared itinerary:', sharedId);

			const response = await fetch(`/api/shared/${sharedId}`);

			if (response.status === 404) {
				error = 'Shared itinerary not found. It may have been deleted.';
				loading = false;
				return;
			}

			if (response.status === 410) {
				error = 'This shared itinerary has expired.';
				loading = false;
				return;
			}

			if (!response.ok) {
				throw new Error(`Failed to load shared itinerary: ${response.status}`);
			}

			const data = await response.json();
			debugLog.ui('✅ Loaded shared itinerary data:', data);

			// Set the itinerary in the store
			itinerary.set(data.itinerary);

			// Store share metadata for the itinerary page
			shareMetadata = {
				created_at: data.created_at,
				expires_at: data.expires_at
			};

			// Store metadata temporarily for the itinerary page
			try {
				sessionStorage.setItem('temp-share-metadata', JSON.stringify(shareMetadata));
			} catch (storageError) {
				console.warn('Failed to store share metadata:', storageError);
				// Continue anyway - the itinerary will still load, just without shared indicators
			}

			// Navigate to the itinerary view immediately - no race condition
			await goto('/itinerary');

		} catch (err) {
			debugLog.error('❌ Failed to load shared itinerary:', err);
			error = 'Failed to load shared itinerary. Please check your connection and try again.';
			loading = false;
		}
	});

	function handleRetry() {
		loading = true;
		error = null;
		// Re-trigger the onMount logic
		window.location.reload();
	}

	function handleGoHome() {
		goto('/');
	}
</script>

<svelte:head>
	<title>Loading Shared Itinerary - Atlas Draft</title>
	<meta name="description" content="Loading shared travel itinerary..." />
</svelte:head>

<div class="shared-loader-container">
	{#if loading}
		<!-- Loading State -->
		<div class="loading-content">
			<div class="loading-header">
				<div class="share-icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
						<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
					</svg>
				</div>
				<h1>Loading Shared Itinerary</h1>
				<p>Getting your shared travel plan ready...</p>
			</div>

			<div class="loading-spinner"></div>

			<div class="loading-details">
				<p>Share ID: <code>{sharedId}</code></p>
			</div>
		</div>

	{:else if error}
		<!-- Error State -->
		<div class="error-content">
			<div class="error-header">
				<div class="error-icon">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<circle cx="12" cy="12" r="10"/>
						<line x1="15" y1="9" x2="9" y2="15"/>
						<line x1="9" y1="9" x2="15" y2="15"/>
					</svg>
				</div>
				<h1>Unable to Load Shared Itinerary</h1>
				<p class="error-message">{error}</p>
			</div>

			<div class="error-actions">
				<button class="retry-button" on:click={handleRetry}>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<polyline points="23,4 23,10 17,10"/>
						<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
					</svg>
					Try Again
				</button>

				<button class="home-button" on:click={handleGoHome}>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
						<polyline points="9,22 9,12 15,12 15,22"/>
					</svg>
					Create Your Own
				</button>
			</div>

			<div class="error-details">
				<p>Share ID: <code>{sharedId}</code></p>
			</div>
		</div>
	{/if}
</div>

<style>
	.shared-loader-container {
		min-height: 100vh;
		background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2rem;
		font-family: system-ui, -apple-system, sans-serif;
	}

	.loading-content,
	.error-content {
		background: white;
		border-radius: 20px;
		padding: 3rem;
		max-width: 500px;
		width: 100%;
		text-align: center;
		box-shadow:
			0 20px 25px -5px rgba(0, 0, 0, 0.1),
			0 10px 10px -5px rgba(0, 0, 0, 0.04);
	}

	.loading-header,
	.error-header {
		margin-bottom: 2rem;
	}

	.share-icon,
	.error-icon {
		width: 64px;
		height: 64px;
		margin: 0 auto 1.5rem;
		color: #0ea5e9;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(14, 165, 233, 0.1);
		border-radius: 50%;
	}

	.error-icon {
		color: #ef4444;
		background: rgba(239, 68, 68, 0.1);
	}

	.share-icon svg,
	.error-icon svg {
		width: 32px;
		height: 32px;
	}

	h1 {
		font-size: 1.875rem;
		font-weight: 700;
		color: #1e293b;
		margin: 0 0 1rem 0;
		letter-spacing: -0.025em;
	}

	p {
		color: #64748b;
		margin: 0;
		line-height: 1.6;
	}

	.error-message {
		color: #374151;
		font-weight: 500;
	}

	.loading-spinner {
		width: 48px;
		height: 48px;
		border: 4px solid #e2e8f0;
		border-radius: 50%;
		border-top-color: #0ea5e9;
		animation: spin 1s linear infinite;
		margin: 2rem auto;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	.error-actions {
		display: flex;
		gap: 1rem;
		margin: 2rem 0;
		flex-wrap: wrap;
		justify-content: center;
	}

	.retry-button,
	.home-button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 1.5rem;
		border: none;
		border-radius: 12px;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.2s ease;
		text-decoration: none;
	}

	.retry-button {
		background: #0ea5e9;
		color: white;
	}

	.retry-button:hover {
		background: #0284c7;
		transform: translateY(-1px);
		box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3);
	}

	.home-button {
		background: #f1f5f9;
		color: #475569;
		border: 1px solid #e2e8f0;
	}

	.home-button:hover {
		background: #e2e8f0;
		color: #334155;
		transform: translateY(-1px);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
	}

	.retry-button svg,
	.home-button svg {
		width: 16px;
		height: 16px;
	}

	.loading-details,
	.error-details {
		margin-top: 2rem;
		padding-top: 2rem;
		border-top: 1px solid #e2e8f0;
	}

	.loading-details p,
	.error-details p {
		font-size: 0.875rem;
		color: #94a3b8;
	}

	code {
		background: #f1f5f9;
		color: #475569;
		padding: 0.125rem 0.375rem;
		border-radius: 4px;
		font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
		font-size: 0.75rem;
	}

	/* Responsive design */
	@media (max-width: 640px) {
		.shared-loader-container {
			padding: 1rem;
		}

		.loading-content,
		.error-content {
			padding: 2rem;
		}

		.error-actions {
			flex-direction: column;
		}

		.retry-button,
		.home-button {
			width: 100%;
			justify-content: center;
		}
	}

	/* Accessibility */
	@media (prefers-reduced-motion: reduce) {
		.loading-spinner {
			animation: none;
		}

		.retry-button:hover,
		.home-button:hover {
			transform: none;
		}
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.loading-content,
		.error-content {
			border: 2px solid #1e293b;
		}

		.share-icon,
		.error-icon {
			background: currentColor;
			color: white;
		}
	}
</style>