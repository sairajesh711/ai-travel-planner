<script lang="ts">
	export let metadata: {
		created_at: string;
		expires_at: string;
	} | null = null;

	export let visible = true;

	function formatDate(isoString: string): string {
		try {
			return new Date(isoString).toLocaleDateString('en-US', {
				year: 'numeric',
				month: 'short',
				day: 'numeric'
			});
		} catch {
			return 'Unknown';
		}
	}

	function getTimeRemaining(expiresAt: string): string {
		try {
			const now = new Date();
			const expiry = new Date(expiresAt);
			const diffMs = expiry.getTime() - now.getTime();

			if (diffMs <= 0) return 'Expired';

			const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

			if (diffDays === 1) return '1 day remaining';
			if (diffDays <= 30) return `${diffDays} days remaining`;

			return 'Available for 30 days';
		} catch {
			return 'Unknown expiry';
		}
	}
</script>

{#if visible && metadata}
	<div class="shared-banner">
		<div class="banner-content">
			<div class="banner-icon">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
					<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
				</svg>
			</div>

			<div class="banner-text">
				<div class="banner-title">
					<strong>Shared Itinerary</strong>
					<span class="banner-badge">View Only</span>
				</div>

				<div class="banner-details">
					<span class="detail-item">
						Created: {formatDate(metadata.created_at)}
					</span>
					<span class="detail-separator">•</span>
					<span class="detail-item time-remaining">
						{getTimeRemaining(metadata.expires_at)}
					</span>
				</div>
			</div>

			<div class="banner-actions">
				<a
					href="/"
					class="create-own-button"
					title="Create your own itinerary"
				>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="12" y1="5" x2="12" y2="19"/>
						<line x1="5" y1="12" x2="19" y2="12"/>
					</svg>
					Create Own
				</a>
			</div>
		</div>
	</div>
{/if}

<style>
	.shared-banner {
		background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
		border: 1px solid #0ea5e9;
		border-radius: 12px;
		padding: 1rem 1.5rem;
		margin-bottom: 1.5rem;
		box-shadow:
			0 1px 3px rgba(14, 165, 233, 0.1),
			0 1px 2px rgba(14, 165, 233, 0.06);
	}

	.banner-content {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.banner-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		background: rgba(14, 165, 233, 0.1);
		border-radius: 10px;
		color: #0ea5e9;
		flex-shrink: 0;
	}

	.banner-icon svg {
		width: 20px;
		height: 20px;
	}

	.banner-text {
		flex: 1;
		min-width: 0;
	}

	.banner-title {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.25rem;
		flex-wrap: wrap;
	}

	.banner-title strong {
		font-size: 1rem;
		font-weight: 600;
		color: #0c4a6e;
		letter-spacing: -0.01em;
	}

	.banner-badge {
		display: inline-flex;
		align-items: center;
		padding: 0.125rem 0.5rem;
		background: rgba(14, 165, 233, 0.15);
		color: #075985;
		font-size: 0.75rem;
		font-weight: 600;
		border-radius: 6px;
		text-transform: uppercase;
		letter-spacing: 0.025em;
	}

	.banner-details {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: #64748b;
		flex-wrap: wrap;
	}

	.detail-item {
		display: inline-block;
	}

	.detail-separator {
		color: #cbd5e1;
		font-weight: 500;
	}

	.time-remaining {
		color: #0ea5e9;
		font-weight: 500;
	}

	.banner-actions {
		flex-shrink: 0;
	}

	.create-own-button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 1rem;
		background: #0ea5e9;
		color: white;
		text-decoration: none;
		font-size: 0.875rem;
		font-weight: 600;
		border-radius: 8px;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		box-shadow: 0 1px 3px rgba(14, 165, 233, 0.2);
	}

	.create-own-button:hover {
		background: #0284c7;
		transform: translateY(-1px);
		box-shadow: 0 2px 6px rgba(14, 165, 233, 0.25);
	}

	.create-own-button:active {
		transform: translateY(0);
	}

	.create-own-button svg {
		width: 16px;
		height: 16px;
	}

	/* Responsive adjustments */
	@media (max-width: 640px) {
		.shared-banner {
			padding: 1rem;
		}

		.banner-content {
			gap: 0.75rem;
		}

		.banner-title {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.5rem;
		}

		.banner-details {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.25rem;
		}

		.detail-separator {
			display: none;
		}

		.create-own-button {
			width: 100%;
			justify-content: center;
		}
	}

	@media (max-width: 480px) {
		.banner-content {
			flex-direction: column;
			align-items: stretch;
		}

		.banner-text {
			text-align: center;
		}

		.banner-title {
			justify-content: center;
			align-items: center;
			flex-direction: row;
		}

		.banner-details {
			justify-content: center;
			flex-direction: row;
		}

		.detail-separator {
			display: inline;
		}
	}

	/* High contrast mode */
	@media (prefers-contrast: high) {
		.shared-banner {
			background: white;
			border: 2px solid #0ea5e9;
		}

		.banner-icon {
			background: #0ea5e9;
			color: white;
		}

		.banner-badge {
			background: #0ea5e9;
			color: white;
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.create-own-button {
			transition: none;
		}

		.create-own-button:hover {
			transform: none;
		}
	}
</style>