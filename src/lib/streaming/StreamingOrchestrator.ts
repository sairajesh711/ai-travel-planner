// StreamingOrchestrator - Centralizes all streaming logic with surgical fixes
import type { ItineraryRequest, ItineraryResponse } from '$lib/types';
import { StreamingClient } from './StreamingClient';
import type { StreamingState } from '$lib/api';
import { debugLog } from '$lib/utils/logger';

export interface StreamingOrchestratorConfig {
	smoothing?: boolean;
	sequenceValidation?: boolean;
	progressTarget?: number;
	smoothingStep?: number;
	smoothingIntervalMs?: number;
}

export interface ArtworkState {
	blur: number;
	brightness: number;
	scale: number;
	transition: string;
}

export interface ProgressHooks {
	onProgressChange?: (progress: number, stage: string) => void;
	onArtworkSync?: (artworkState: ArtworkState) => void;
}

export interface StreamingEventHandlers {
	onStateChange: (state: StreamingState) => void;
	onComplete: (result: ItineraryResponse) => void;
	onError: (error: string, skeleton?: any) => void;
}

export class StreamingOrchestrator {
	private client: StreamingClient;
	private lastSequence = 0;
	private lastProgress = 0;
	private smoothTimer: ReturnType<typeof setInterval> | null = null;
	private hasCompleted = false;
	private lastRealState: StreamingState | null = null; // Store real state to preserve skeleton data
	private lastSkeleton: any = null; // Track skeleton for data preservation

	constructor(
		private config: StreamingOrchestratorConfig = {},
		private handlers: StreamingEventHandlers,
		private progressHooks?: ProgressHooks
	) {
		this.config = {
			smoothing: true,
			sequenceValidation: true,
			progressTarget: 88,
			smoothingStep: 1,
			smoothingIntervalMs: 700,
			...config
		};

		this.client = new StreamingClient({
			smoothing: false, // We handle smoothing at orchestrator level
			sequenceValidation: false // We handle validation here
		});
	}

	async generate(request: ItineraryRequest): Promise<void> {
		debugLog.streaming('🎼 StreamingOrchestrator.generate called with request:', request);
		
		// Reset state
		this.reset();
		this.hasCompleted = false;

		// Start progress smoother immediately for quiet periods
		if (this.config.smoothing) {
			this.startSmoothing();
		}

		// Use StreamingClient for actual generation
		const unsubscribe = this.client.subscribe((context) => {
			if (context.phase === 'completed') {
				this.handleComplete(context.result);
			} else if (context.phase === 'error') {
				this.handleError(context.error || 'Generation failed', context.skeleton);
			} else if (context.phase === 'streaming' && context.streamingState) {
				debugLog.streaming('🎼 StreamingOrchestrator.handleUpdate called with:', context.streamingState);
				this.handleUpdate(context.streamingState);
			}
		});

		try {
			await this.client.generate(request);
		} finally {
			unsubscribe();
		}
	}

	private handleUpdate(state: StreamingState) {
		// CRITICAL FIX: Sequence and progress guards to prevent UI jumps
		if (this.config.sequenceValidation && state.sequence !== undefined) {
			if (state.sequence <= this.lastSequence) {
				debugLog.streaming(`⚠️ Ignoring old/duplicate sequence: ${state.sequence} (last: ${this.lastSequence})`);
				return;
			}
			this.lastSequence = state.sequence;
		}

		// Ensure monotonic progress (no backwards jumps)
		let guardedProgress = Math.max(this.lastProgress, state.progress || 0);
		
		// CRITICAL FIX: Heartbeat progress capping (clamp to ≤85% for Path B keep-alive)
		if (state.stage === 'heartbeat') {
			guardedProgress = Math.min(guardedProgress, 85);
		}

		const guardedState = { ...state, progress: guardedProgress };
		this.lastProgress = guardedProgress;

		// CRITICAL FIX: Show anticipation panel for Path C without waiting for skeleton
		if (state.generationPath === 'deterministic' && state.stage === 'analyzing' && !state.skeleton) {
			guardedState.stage = 'anticipation';
			guardedState.message = 'Crafting your perfect city adventure...';
			guardedState.progress = Math.max(guardedProgress, 20);
		}

		// Stop smoothing if real progress jump occurs
		if (this.config.smoothing && state.progress && state.progress > this.lastProgress + 5) {
			this.stopSmoothing();
		}

		debugLog.streaming('🔄 Stream update:', guardedState.stage, guardedProgress + '%', state.sequence ? `seq:${state.sequence}` : '');
		
		// Store real state to preserve skeleton data for synthetic updates
		this.lastRealState = guardedState;
		
		// CRITICAL: Capture skeleton data when available for later use
		if (guardedState.skeleton && guardedState.skeleton.unique_bases) {
			this.lastSkeleton = guardedState.skeleton;
		}
		
		// Trigger progress hooks
		this.triggerProgressHooks(guardedProgress, guardedState.stage);
		
		this.handlers.onStateChange(guardedState);
	}

	private handleComplete(result: ItineraryResponse) {
		this.hasCompleted = true;
		this.stopSmoothing();
		
		// CRITICAL: Preserve skeleton unique_bases if missing in final result
		let enhancedResult = result;
		if ((!result.unique_bases || result.unique_bases.length === 0) && this.lastSkeleton?.unique_bases?.length > 0) {
			enhancedResult = {
				...result,
				unique_bases: this.lastSkeleton.unique_bases,
				trip_architecture: result.trip_architecture || this.lastSkeleton.architecture
			};
			debugLog.streaming('✅ Enhanced result with skeleton unique_bases:', this.lastSkeleton.unique_bases);
		}
		
		// CRITICAL FIX: Don't change generationState - keep it 'streaming' so completion UI renders
		// Create completion state and let UI render inline completion
		const completionState: StreamingState = {
			stage: 'complete',
			message: 'Your adventure is ready!',
			progress: 100,
			itinerary: enhancedResult
		};

		debugLog.streaming('✅ Streaming complete - showing inline completion:', enhancedResult);
		this.handlers.onStateChange(completionState);
		this.handlers.onComplete(enhancedResult);
	}

	private handleError(error: string, skeleton?: any) {
		this.hasCompleted = true;
		this.stopSmoothing();

		const errorState: StreamingState = {
			stage: 'error',
			message: 'Something went wrong',
			progress: 0,
			error,
			canRetry: true
		};

		this.handlers.onStateChange(errorState);
		this.handlers.onError(error, skeleton);
	}

	// CRITICAL FIX: Add progress smoother for quiet periods
	private startSmoothing() {
		this.stopSmoothing();
		
		this.smoothTimer = setInterval(() => {
			if (this.hasCompleted) {
				this.stopSmoothing();
				return;
			}

			const currentProgress = this.lastProgress;
			const target = this.config.progressTarget!;
			const step = this.config.smoothingStep!;
			
			if (currentProgress >= target) {
				this.stopSmoothing();
				return;
			}

			const newProgress = Math.min(target, currentProgress + step);
			if (newProgress !== currentProgress) {
				this.lastProgress = newProgress;
				
				// Trigger progress hooks for smooth updates too
				this.triggerProgressHooks(newProgress, 'analyzing');
				
				// Create synthetic progress update preserving important real state
				const syntheticState: StreamingState = {
					// Preserve critical state from last real update
					...this.lastRealState,
					// Only update progress for smoothing
					progress: newProgress,
					// Only override stage/message if no important stage is set
					...((!this.lastRealState?.stage || this.lastRealState.stage === 'analyzing') && {
						stage: 'analyzing',
						message: 'Processing your request...'
					})
				};
				
				debugLog.streaming('🔄 Synthetic update (preserving skeleton):', syntheticState.stage, 'skeleton:', !!syntheticState.skeleton);
				this.handlers.onStateChange(syntheticState);
			}
		}, this.config.smoothingIntervalMs);
	}

	private stopSmoothing() {
		if (this.smoothTimer) {
			clearInterval(this.smoothTimer);
			this.smoothTimer = null;
		}
	}

	private reset() {
		this.stopSmoothing();
		this.lastSequence = 0;
		this.lastProgress = 0;
		this.hasCompleted = false;
	}

	// Progress hooks for artwork synchronization
	private triggerProgressHooks(progress: number, stage: string) {
		if (!this.progressHooks) return;
		
		this.progressHooks.onProgressChange?.(progress, stage);
		
		const artworkState = this.deriveArtworkState(progress, stage);
		this.progressHooks.onArtworkSync?.(artworkState);
	}

	private deriveArtworkState(progress: number, stage: string): ArtworkState {
		const normalizedProgress = Math.max(0, Math.min(100, progress)) / 100;
		
		// Map progress to visual states
		const blur = (1 - normalizedProgress) * 6; // 6px → 0px
		const brightness = 0.4 + (normalizedProgress * 0.4); // 0.4 → 0.8
		const scale = 0.98 + (normalizedProgress * 0.04); // 0.98 → 1.02
		
		// Different transitions for different stages
		const transition = stage === 'complete' ? 
			'all 800ms cubic-bezier(0.4, 0, 0.2, 1)' : 
			'all 400ms cubic-bezier(0.4, 0, 0.2, 1)';

		return {
			blur,
			brightness,
			scale,
			transition
		};
	}

	abort() {
		this.client.abort();
		this.stopSmoothing();
		this.hasCompleted = true;
	}

	destroy() {
		this.abort();
		this.client.destroy();
	}
}