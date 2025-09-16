<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { ItineraryResponse } from '$lib/types';
	import { showError, showSuccess } from '$lib/stores/toasts';

	export let itinerary: ItineraryResponse;
	export let disabled = false;

	const dispatch = createEventDispatcher();

	let isSharing = false;
	let shareUrl = '';
	let showShareModal = false;
	let copySuccess = false;

	async function handleShare() {
		if (isSharing || disabled) return;

		isSharing = true;
		try {
			// Call backend API to create share
			const response = await fetch('/api/share', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Accept': 'application/json'
				},
				body: JSON.stringify({
					itinerary: itinerary,
					expires_days: 30
				})
			});

			if (!response.ok) {
				throw new Error(`Failed to create share: ${response.status} ${response.statusText}`);
			}

			const result = await response.json();
			shareUrl = result.share_url;
			showShareModal = true;

			// Auto-copy to clipboard
			try {
				await navigator.clipboard.writeText(shareUrl);
				copySuccess = true;
				setTimeout(() => copySuccess = false, 2000);
				showSuccess('Share Link Created', 'Link copied to clipboard! Ready to share.');
			} catch (clipError) {
				console.warn('Failed to auto-copy to clipboard:', clipError);
				showSuccess('Share Link Created', 'Link created successfully! Copy it from the modal below.');
			}

			dispatch('share-created', { shareUrl });

		} catch (error) {
			console.error('Failed to create share:', error);
			dispatch('share-error', { error: error.message });

			// Show user-friendly error with toast
			showError('Share Failed', 'Unable to create share link. Please try again.');
		} finally {
			isSharing = false;
		}
	}

	async function copyToClipboard() {
		try {
			await navigator.clipboard.writeText(shareUrl);
			copySuccess = true;
			setTimeout(() => copySuccess = false, 2000);
		} catch (error) {
			console.error('Failed to copy to clipboard:', error);
			// Fallback: select the text
			const urlInput = document.getElementById('share-url-input') as HTMLInputElement;
			if (urlInput) {
				urlInput.select();
				document.execCommand('copy');
			}
		}
	}

	function closeModal() {
		showShareModal = false;
		shareUrl = '';
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			closeModal();
		}
	}
</script>

<svelte:window on:keydown={handleKeydown} />

<!-- Share Button -->
<button
	class="share-button"
	class:sharing={isSharing}
	class:disabled={disabled}
	on:click={handleShare}
	{disabled}
	title="Share this itinerary"
>
	{#if isSharing}
		<div class="loading-spinner"></div>
		<span>Creating link...</span>
	{:else}
		<svg class="share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
			<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
			<polyline points="16,6 12,2 8,6"/>
			<line x1="12" y1="2" x2="12" y2="15"/>
		</svg>
		<span>Share</span>
	{/if}
</button>

<!-- Share Modal -->
{#if showShareModal}
	<div class="modal-overlay" on:click|self={closeModal}>
		<div class="modal-content">
			<div class="modal-header">
				<h3>Share Your Itinerary</h3>
				<button class="close-button" on:click={closeModal}>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="18" y1="6" x2="6" y2="18"/>
						<line x1="6" y1="6" x2="18" y2="18"/>
					</svg>
				</button>
			</div>

			<div class="modal-body">
				<p class="share-description">
					Share this link with anyone to let them view your itinerary. The link will expire in 30 days.
				</p>

				<div class="url-container">
					<input
						id="share-url-input"
						type="text"
						readonly
						value={shareUrl}
						class="url-input"
					/>
					<button
						class="copy-button"
						class:success={copySuccess}
						on:click={copyToClipboard}
						title={copySuccess ? 'Copied!' : 'Copy to clipboard'}
					>
						{#if copySuccess}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<polyline points="20,6 9,17 4,12"/>
							</svg>
						{:else}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
								<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
							</svg>
						{/if}
					</button>
				</div>

				{#if copySuccess}
					<p class="copy-success">✓ Copied to clipboard!</p>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.share-button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 1rem;
		background: linear-gradient(135deg, #c2410c 0%, #ea580c 100%);
		color: white;
		border: none;
		border-radius: 12px;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		box-shadow:
			0 2px 8px rgba(194, 65, 12, 0.2),
			0 1px 3px rgba(194, 65, 12, 0.3);
	}

	.share-button:hover:not(.disabled):not(.sharing) {
		transform: translateY(-1px);
		box-shadow:
			0 4px 12px rgba(194, 65, 12, 0.25),
			0 2px 6px rgba(194, 65, 12, 0.35);
		background: linear-gradient(135deg, #dc2626 0%, #c2410c 100%);
	}

	.share-button:active:not(.disabled):not(.sharing) {
		transform: translateY(0);
	}

	.share-button.sharing {
		background: #6b7280;
		cursor: not-allowed;
		transform: none;
		box-shadow:
			0 1px 3px rgba(0, 0, 0, 0.1),
			0 1px 2px rgba(0, 0, 0, 0.06);
	}

	.share-button.disabled {
		background: #e5e7eb;
		color: #9ca3af;
		cursor: not-allowed;
		box-shadow: none;
	}

	.share-icon {
		width: 16px;
		height: 16px;
	}

	.loading-spinner {
		width: 16px;
		height: 16px;
		border: 2px solid rgba(255, 255, 255, 0.3);
		border-radius: 50%;
		border-top-color: white;
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	/* Modal styles */
	.modal-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(4px);
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
	}

	.modal-content {
		background: white;
		border-radius: 16px;
		box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
		max-width: 500px;
		width: 100%;
		overflow: hidden;
	}

	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.5rem;
		border-bottom: 1px solid #f1f5f9;
	}

	.modal-header h3 {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
		color: #0f172a;
	}

	.close-button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		background: transparent;
		border: none;
		border-radius: 8px;
		color: #64748b;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.close-button:hover {
		background: #f1f5f9;
		color: #0f172a;
	}

	.close-button svg {
		width: 20px;
		height: 20px;
	}

	.modal-body {
		padding: 1.5rem;
	}

	.share-description {
		margin: 0 0 1.5rem 0;
		color: #64748b;
		font-size: 0.875rem;
		line-height: 1.5;
	}

	.url-container {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.url-input {
		flex: 1;
		padding: 0.75rem;
		border: 1px solid #e2e8f0;
		border-radius: 8px;
		background: #f8fafc;
		font-family: monospace;
		font-size: 0.875rem;
		color: #334155;
	}

	.url-input:focus {
		outline: none;
		border-color: #c2410c;
		box-shadow: 0 0 0 3px rgba(194, 65, 12, 0.1);
	}

	.copy-button {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.75rem;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 8px;
		color: #64748b;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.copy-button:hover {
		background: #f1f5f9;
		border-color: #cbd5e1;
		color: #334155;
	}

	.copy-button.success {
		background: #dcfce7;
		border-color: #86efac;
		color: #166534;
	}

	.copy-button svg {
		width: 20px;
		height: 20px;
	}

	.copy-success {
		margin: 0;
		color: #166534;
		font-size: 0.875rem;
		font-weight: 500;
	}

	/* Responsive */
	@media (max-width: 640px) {
		.modal-overlay {
			padding: 1rem;
		}

		.modal-header,
		.modal-body {
			padding: 1rem;
		}

		.url-container {
			flex-direction: column;
		}

		.copy-button {
			align-self: center;
			width: fit-content;
		}
	}
</style>