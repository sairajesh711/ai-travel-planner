// State Machine for Streaming Generation
import type { StreamingState } from '$lib/types';

export type GenerationPhase = 'idle' | 'streaming' | 'completed' | 'error';

export interface GenerationContext {
	phase: GenerationPhase;
	streamingState?: StreamingState;
	result?: any;
	error?: string;
	skeleton?: any;
}

export class StreamingStateMachine {
	private context: GenerationContext = { phase: 'idle' };
	private subscribers = new Set<(context: GenerationContext) => void>();

	// State transitions
	startGeneration() {
		this.transition({ phase: 'streaming' });
	}

	updateStream(streamingState: StreamingState) {
		if (this.context.phase !== 'streaming') return;
		this.transition({ 
			...this.context, 
			streamingState 
		});
	}

	complete(result: any) {
		this.transition({ 
			phase: 'completed', 
			result,
			streamingState: undefined 
		});
	}

	error(error: string, skeleton?: any) {
		this.transition({ 
			phase: 'error', 
			error, 
			skeleton 
		});
	}

	reset() {
		this.transition({ phase: 'idle' });
	}

	// Subscription management
	subscribe(callback: (context: GenerationContext) => void) {
		this.subscribers.add(callback);
		return () => this.subscribers.delete(callback);
	}

	private transition(newContext: GenerationContext) {
		this.context = newContext;
		this.subscribers.forEach(callback => callback(this.context));
	}

	get currentContext() {
		return this.context;
	}
}