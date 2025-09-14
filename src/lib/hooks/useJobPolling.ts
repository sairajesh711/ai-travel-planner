// Hybrid job polling hook for skeleton preview
import { writable, type Writable } from 'svelte/store';
import { onDestroy } from 'svelte';
import type { HybridJobResponse, HybridJobStatus } from '../types';
import { pollHybridJob } from '../api';

interface JobPollingState {
	status: HybridJobStatus;
	skeleton: HybridJobResponse['skeleton'];
	quality: HybridJobResponse['quality'];
	result: HybridJobResponse['result'];
	error: string | null;
	isLoading: boolean;
}

export function useJobPolling(jobId: string) {
	// Create reactive store for job state
	const state: Writable<JobPollingState> = writable({
		status: 'queued',
		skeleton: null,
		quality: null,
		result: null,
		error: null,
		isLoading: true
	});

	let pollInterval: NodeJS.Timeout | null = null;
	let abortController: AbortController | null = null;

	const startPolling = async () => {
		console.log('🔄 Starting job polling for:', jobId);
		
		const poll = async () => {
			if (!abortController) {
				abortController = new AbortController();
			}

			try {
				const job = await pollHybridJob(jobId, abortController.signal);
				
				state.update(current => ({
					...current,
					status: job.status,
					skeleton: job.skeleton,
					quality: job.quality,
					result: job.result,
					error: job.error,
					isLoading: !['done', 'error'].includes(job.status)
				}));

				console.log('📡 Job status:', job.status, job.skeleton ? '(skeleton available)' : '');

				// Stop polling when job is complete or failed
				if (['done', 'error'].includes(job.status)) {
					if (pollInterval) {
						clearInterval(pollInterval);
						pollInterval = null;
					}
					console.log('✅ Polling complete. Final status:', job.status);
				}

			} catch (error) {
				console.error('❌ Job polling error:', error);
				
				const errorMessage = error instanceof Error ? error.message : 'Unknown polling error';
				
				state.update(current => ({
					...current,
					error: errorMessage,
					isLoading: false
				}));

				// Stop polling on error
				if (pollInterval) {
					clearInterval(pollInterval);
					pollInterval = null;
				}
			}
		};

		// Initial poll
		await poll();

		// Set up interval polling (every 1.5 seconds)
		pollInterval = setInterval(poll, 1500);
	};

	const stopPolling = () => {
		console.log('🛑 Stopping job polling');
		
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
		
		if (abortController) {
			abortController.abort();
			abortController = null;
		}
	};

	// Start polling immediately
	startPolling();

	// Cleanup function for component destruction
	const cleanup = () => {
		stopPolling();
	};

	// Auto-cleanup when component is destroyed (Svelte specific)
	if (typeof onDestroy !== 'undefined') {
		onDestroy(cleanup);
	}

	return {
		state,
		stopPolling,
		cleanup
	};
}

// Helper function to get display text for job status
export function getStatusDisplayText(status: HybridJobStatus): string {
	switch (status) {
		case 'queued':
			return 'Analyzing your destination...';
		case 'skeleton_ready':
			return 'Preview ready! Crafting detailed itinerary...';
		case 'filling':
			return 'AI generating detailed activities...';
		case 'done':
			return 'Complete itinerary ready!';
		case 'error':
			return 'Something went wrong';
		default:
			return 'Processing...';
	}
}

// Helper function to get pattern display text
export function getPatternDisplayText(pattern: string): string {
	switch (pattern) {
		case 'single_base':
			return 'Single base adventure';
		case 'multi_hub':
			return 'Multi-hub exploration';
		case 'linear':
			return 'Linear journey';
		default:
			return pattern;
	}
}