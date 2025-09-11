// FormController - Handles form state, validation, and persistence
import type { ItineraryRequest } from '$lib/types';

export interface ValidationResult {
	isValid: boolean;
	errors: Record<string, string>;
	warnings: Record<string, string>;
}

export interface FormState {
	data: Partial<ItineraryRequest>;
	isValid: boolean;
	isDirty: boolean;
	lastSaved?: Date;
}

export class FormController {
	private state: FormState = {
		data: {},
		isValid: false,
		isDirty: false
	};
	
	private subscribers = new Set<(state: FormState) => void>();
	private storageKey = 'ai-itinerary-form-state';

	constructor() {
		if (typeof window !== 'undefined') {
			this.loadFromStorage();
		}
	}

	// State management
	updateField<K extends keyof ItineraryRequest>(field: K, value: ItineraryRequest[K]) {
		this.state = {
			...this.state,
			data: { ...this.state.data, [field]: value },
			isDirty: true
		};
		
		// Validate on change
		const validation = this.validate();
		this.state.isValid = validation.isValid;
		
		this.notifySubscribers();
		this.saveToStorage();
	}

	updateFields(fields: Partial<ItineraryRequest>) {
		this.state = {
			...this.state,
			data: { ...this.state.data, ...fields },
			isDirty: true
		};
		
		const validation = this.validate();
		this.state.isValid = validation.isValid;
		
		this.notifySubscribers();
		this.saveToStorage();
	}

	reset() {
		this.state = {
			data: {},
			isValid: false,
			isDirty: false
		};
		
		this.clearStorage();
		this.notifySubscribers();
	}

	// Validation
	validate(): ValidationResult {
		const errors: Record<string, string> = {};
		const warnings: Record<string, string> = {};
		const data = this.state.data;

		// Required fields
		if (!data.destination?.trim()) {
			errors.destination = 'Destination is required';
		}

		if (!data.start_date) {
			errors.start_date = 'Start date is required';
		} else {
			const startDate = new Date(data.start_date);
			const today = new Date();
			today.setHours(0, 0, 0, 0);
			
			if (startDate < today) {
				warnings.start_date = 'Start date is in the past';
			}
		}

		// Date logic validation
		if (data.start_date && data.end_date) {
			const start = new Date(data.start_date);
			const end = new Date(data.end_date);
			
			if (end <= start) {
				errors.end_date = 'End date must be after start date';
			}
			
			const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
			if (daysDiff > 30) {
				warnings.duration = 'Long trips may take extra time to generate';
			}
		}

		// Duration validation
		if (data.duration_days) {
			if (data.duration_days < 1) {
				errors.duration_days = 'Duration must be at least 1 day';
			} else if (data.duration_days > 30) {
				warnings.duration_days = 'Long trips may take extra time to generate';
			}
		}

		// Budget validation
		if (data.max_daily_budget && data.max_daily_budget <= 0) {
			errors.max_daily_budget = 'Budget must be positive';
		}

		// Travelers validation
		if (data.travelers_count && data.travelers_count < 1) {
			errors.travelers_count = 'Must have at least 1 traveler';
		} else if (data.travelers_count && data.travelers_count > 20) {
			warnings.travelers_count = 'Large groups may need special accommodations';
		}

		return {
			isValid: Object.keys(errors).length === 0,
			errors,
			warnings
		};
	}

	// Submission preparation
	prepareSubmission(): { isReady: boolean; data?: ItineraryRequest; errors?: string[] } {
		const validation = this.validate();
		
		if (!validation.isValid) {
			return {
				isReady: false,
				errors: Object.values(validation.errors)
			};
		}

		// Ensure required fields and set defaults
		const submissionData: ItineraryRequest = {
			destination: this.state.data.destination!,
			start_date: this.state.data.start_date!,
			end_date: this.state.data.end_date,
			duration_days: this.state.data.duration_days || this.calculateDuration(),
			interests: this.state.data.interests || [],
			travelers_count: this.state.data.travelers_count || 1,
			budget_level: this.state.data.budget_level || 'moderate',
			pace: this.state.data.pace || 'balanced',
			language: 'en',
			preferred_transport: this.state.data.preferred_transport || ['public_transit', 'walk'],
			home_currency: this.state.data.home_currency || 'USD',
			max_daily_budget: this.state.data.max_daily_budget,
			arrival_city: this.state.data.arrival_city,
			departure_city: this.state.data.departure_city,
			preferred_pattern: this.state.data.preferred_pattern
		};

		// Store for potential recovery
		localStorage.setItem('lastPayload', JSON.stringify(submissionData));

		return {
			isReady: true,
			data: submissionData
		};
	}

	private calculateDuration(): number {
		if (this.state.data.start_date && this.state.data.end_date) {
			const start = new Date(this.state.data.start_date);
			const end = new Date(this.state.data.end_date);
			return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
		}
		return 3; // Default duration
	}

	// Persistence - with SSR safety
	private saveToStorage() {
		if (typeof window === 'undefined') return; // SSR safety
		
		try {
			const stateToSave = {
				...this.state,
				lastSaved: new Date()
			};
			localStorage.setItem(this.storageKey, JSON.stringify(stateToSave));
		} catch (error) {
			console.warn('Failed to save form state to localStorage:', error);
		}
	}

	private loadFromStorage() {
		if (typeof window === 'undefined') return; // SSR safety
		
		try {
			const saved = localStorage.getItem(this.storageKey);
			if (saved) {
				const parsedState = JSON.parse(saved);
				this.state = {
					...parsedState,
					lastSaved: parsedState.lastSaved ? new Date(parsedState.lastSaved) : undefined
				};
			}
		} catch (error) {
			console.warn('Failed to load form state from localStorage:', error);
		}
	}

	private clearStorage() {
		if (typeof window === 'undefined') return; // SSR safety
		
		try {
			localStorage.removeItem(this.storageKey);
		} catch (error) {
			console.warn('Failed to clear form state from localStorage:', error);
		}
	}

	// Subscription management
	subscribe(callback: (state: FormState) => void) {
		this.subscribers.add(callback);
		callback(this.state); // Immediate call with current state
		
		return () => this.subscribers.delete(callback);
	}

	private notifySubscribers() {
		this.subscribers.forEach(callback => callback(this.state));
	}

	// Getters
	get currentState(): FormState {
		return { ...this.state };
	}

	get formData(): Partial<ItineraryRequest> {
		return { ...this.state.data };
	}

	get isValid(): boolean {
		return this.state.isValid;
	}

	get isDirty(): boolean {
		return this.state.isDirty;
	}
}