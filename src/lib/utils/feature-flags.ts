// Feature flag utilities for Atlas Draft
export class FeatureFlags {
	private static flags: Record<string, boolean> = {
		// Hybrid Powerhouse UI features
		ATLAS_UI_HYBRID: true, // Master flag for all HP features - enabled by default
		HP_UI_PATTERN_BADGES: false,
		HP_UI_ALT_BUTTON: false,
		HP_UI_BUDGET_STRUCT: false,
		// Enhanced overlay mode with artwork sync
		HP_OVERLAY_MODE: true, // Enhanced loading overlay with artwork sync
	};

	static init() {
		// Load from environment variables
		if (typeof window !== 'undefined') {
			// Client-side: check for debug flags in localStorage or URL params
			const urlParams = new URLSearchParams(window.location.search);
			if (urlParams.has('hybrid')) {
				this.flags.ATLAS_UI_HYBRID = true;
			}
			
			// Check localStorage for persistent flags
			const storedFlags = localStorage.getItem('atlas-feature-flags');
			if (storedFlags) {
				try {
					const parsed = JSON.parse(storedFlags);
					Object.assign(this.flags, parsed);
				} catch (e) {
					console.warn('Invalid feature flags in localStorage:', e);
				}
			}
		}

		// Server-side: check environment variables
		if (import.meta.env.ATLAS_UI_HYBRID === 'true') {
			this.flags.ATLAS_UI_HYBRID = true;
		}
	}

	static isEnabled(flagName: string): boolean {
		return this.flags[flagName] || false;
	}

	static enable(flagName: string) {
		this.flags[flagName] = true;
		if (typeof window !== 'undefined') {
			localStorage.setItem('atlas-feature-flags', JSON.stringify(this.flags));
		}
	}

	static disable(flagName: string) {
		this.flags[flagName] = false;
		if (typeof window !== 'undefined') {
			localStorage.setItem('atlas-feature-flags', JSON.stringify(this.flags));
		}
	}

	// Convenience methods for common checks
	static get hybridUI(): boolean {
		return this.isEnabled('ATLAS_UI_HYBRID');
	}

	static get budgetStructured(): boolean {
		return this.hybridUI && this.isEnabled('HP_UI_BUDGET_STRUCT');
	}

	static get patternBadges(): boolean {
		return this.hybridUI && this.isEnabled('HP_UI_PATTERN_BADGES');
	}

	static get overlayMode(): boolean {
		return this.hybridUI && this.isEnabled('HP_OVERLAY_MODE');
	}
}

// Initialize on module load
FeatureFlags.init();