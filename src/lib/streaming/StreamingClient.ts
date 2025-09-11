// Clean API Client for Streaming Generation
import { generateItineraryStream, type StreamingCallbacks } from '$lib/api';
import type { ItineraryRequest } from '$lib/types';
import { StreamingStateMachine } from './StreamingStateMachine';
import { ProgressSmoother } from './ProgressSmoother';

export interface StreamingClientConfig {
	smoothing?: boolean;
	sequenceValidation?: boolean;
}

export class StreamingClient {
	private stateMachine = new StreamingStateMachine();
	private progressSmoother = new ProgressSmoother();
	private lastSequence = 0;
	private lastProgress = 0;
	private abortController?: AbortController;

	constructor(private config: StreamingClientConfig = {}) {
		this.config = {
			smoothing: true,
			sequenceValidation: true,
			...config
		};
	}

	async generate(request: ItineraryRequest): Promise<void> {
		console.log('🌊 StreamingClient.generate called with request:', request);
		
		// Reset state
		this.abort();
		this.stateMachine.reset();
		this.lastSequence = 0;
		this.lastProgress = 0;
		this.abortController = new AbortController();

		// Start generation
		this.stateMachine.startGeneration();

		// Start smooth progress if enabled
		if (this.config.smoothing) {
			this.progressSmoother.start((progress) => {
				this.stateMachine.updateStream({
					stage: 'analyzing',
					message: 'Processing your request...',
					progress
				});
			});
		}

		const callbacks: StreamingCallbacks = {
			onUpdate: (state) => {
				console.log('📡 StreamingClient.onUpdate received:', state);
				this.handleUpdate(state);
			},
			onComplete: (result) => this.handleComplete(result),
			onError: (error, skeleton) => this.handleError(error, skeleton)
		};

		try {
			console.log('🌊 StreamingClient calling generateItineraryStream...');
			await generateItineraryStream(request, callbacks, this.abortController.signal);
			console.log('🌊 StreamingClient generateItineraryStream completed');
		} catch (error) {
			console.error('🌊 StreamingClient generateItineraryStream error:', error);
			if (error.name !== 'AbortError') {
				this.handleError(error.message || 'Generation failed');
			}
		}
	}

	abort() {
		this.abortController?.abort();
		this.progressSmoother.stop();
	}

	subscribe(callback: (context: any) => void) {
		return this.stateMachine.subscribe(callback);
	}

	private handleUpdate(state: any) {
		// Sequence validation
		if (this.config.sequenceValidation && state.sequence) {
			if (state.sequence <= this.lastSequence) {
				console.warn(`Ignoring old sequence: ${state.sequence} (last: ${this.lastSequence})`);
				return;
			}
			this.lastSequence = state.sequence;
		}

		// Progress monotonicity
		const guardedProgress = Math.max(this.lastProgress, state.progress || 0);
		const guardedState = { ...state, progress: guardedProgress };
		this.lastProgress = guardedProgress;

		// Update progress smoother if real progress jump
		if (this.config.smoothing && state.progress > this.lastProgress + 5) {
			this.progressSmoother.jumpTo(state.progress);
		}

		this.stateMachine.updateStream(guardedState);
	}

	private handleComplete(result: any) {
		this.progressSmoother.stop();
		this.stateMachine.complete(result);
	}

	private handleError(error: string, skeleton?: any) {
		this.progressSmoother.stop();
		this.stateMachine.error(error, skeleton);
	}

	destroy() {
		this.abort();
		this.progressSmoother.destroy();
	}
}