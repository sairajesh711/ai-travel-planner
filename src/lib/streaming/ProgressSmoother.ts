// Smooth Progress Animation Utility
export interface ProgressSmootherConfig {
	target?: number;
	step?: number;
	intervalMs?: number;
}

export class ProgressSmoother {
	private timer: ReturnType<typeof setInterval> | null = null;
	private currentProgress = 0;
	private onUpdate?: (progress: number) => void;

	constructor(private config: ProgressSmootherConfig = {}) {
		this.config = {
			target: 88,
			step: 1,
			intervalMs: 700,
			...config
		};
	}

	start(onUpdate: (progress: number) => void, initialProgress = 0) {
		this.stop();
		this.currentProgress = initialProgress;
		this.onUpdate = onUpdate;
		
		this.timer = setInterval(() => {
			if (this.currentProgress >= this.config.target!) {
				this.stop();
				return;
			}
			
			this.currentProgress = Math.min(
				this.config.target!, 
				this.currentProgress + this.config.step!
			);
			
			this.onUpdate?.(this.currentProgress);
		}, this.config.intervalMs);
	}

	jumpTo(progress: number) {
		this.currentProgress = Math.max(this.currentProgress, progress);
		this.onUpdate?.(this.currentProgress);
	}

	stop() {
		if (this.timer) {
			clearInterval(this.timer);
			this.timer = null;
		}
	}

	destroy() {
		this.stop();
		this.onUpdate = undefined;
	}
}