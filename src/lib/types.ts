// src/lib/types.ts

export type MoneyEstimate = {
	currency: string;
	amount_min?: number | null;
	amount_max?: number | null;
	notes?: string | null;
};

export type Coordinates = { lat: number; lng: number };

export type Place = {
	name: string;
	address?: string | null;
	coordinates?: Coordinates | null;
	google_maps_url?: string | null;
	website?: string | null;
};

export type BookingInfo = {
	required?: boolean;
	recommended_timeframe?: string | null;
	url?: string | null;
	cost?: MoneyEstimate | null;
	confirmation_ref?: string | null;
};

export type TravelLeg = {
	mode:
		| 'walk'
		| 'public_transit'
		| 'train'
		| 'bus'
		| 'car'
		| 'bike'
		| 'rideshare'
		| 'flight'
		| 'ferry';
	distance_km?: number | null;
	duration_minutes?: number | null;
	from_place?: Place | null;
	to_place?: Place | null;
	notes?: string | null;
};

export type Activity = {
	title: string;
	category:
		| 'sightseeing'
		| 'museum'
		| 'landmark'
		| 'food'
		| 'coffee'
		| 'bar'
		| 'nightlife'
		| 'shopping'
		| 'nature'
		| 'beach'
		| 'hike'
		| 'experience'
		| 'transport'
		| 'hotel'
		| 'break';
	start_time?: string | null; // "HH:MM:SS"
	end_time?: string | null;
	place?: Place | null;
	description?: string | null;
	booking?: BookingInfo | null;
	estimated_cost?: MoneyEstimate | null;
	travel_from_prev?: TravelLeg | null;
	tags?: string[];
	tips?: string[];
};

export type WeatherSummary = {
	summary?: string | null;
	high_c?: number | null;
	low_c?: number | null;
	precip_chance?: number | null; // 0..1
};

export type BudgetSummary = {
	currency_local: string;           // Local currency code (e.g., "JPY", "EUR")
	target_local: number;            // Target spend in local currency (90% of user's budget)
	estimate_local_min?: number;     // Minimum estimated cost (null if no data)
	estimate_local_max?: number;     // Maximum estimated cost (null if no data)  
	estimate_local_p75: number;      // 75th percentile estimate (main calculation)
	variance_pct: number;            // (estimate - target) / target * 100
	status: "UNDER" | "ON" | "OVER"; // UNDER: <-15%, ON: -15% to +10%, OVER: >+10%
	confidence: "low" | "med" | "high"; // Data quality indicator
};

export type DayPlan = {
	day_index: number;
	date: string; // YYYY-MM-DD
	summary?: string | null;
	weather?: WeatherSummary | null;
	activities: Activity[];
	notes: string[];
	budget?: BudgetSummary | null; // Optional structured budget data
	base_location?: string; // Which city/base you're staying in
	is_travel_day?: boolean; // Whether this is primarily a travel day
};

export type Logistics = {
	arrival?: TravelLeg | null;
	departure?: TravelLeg | null;
	transit_tips: string[];
	safety_etiquette: string[];
	map_overview_url?: string | null;
};

export type Meta = {
	schema_version: string;
	generated_at_iso?: string | null;
	generator: string;
};

export type TripArchitecture = {
	pattern: "single_base" | "multi_hub" | "linear";
	looped: boolean;
	hubs?: {
		name: string;
		nights: number;
		arrival_day: number;
		departure_day: number;
		rationale: string;
	}[];
	legs?: { from: string; to: string; days: number }[];
	rationale: string; // Overall trip rationale
};

export type ItineraryResponse = {
	destination: string;
	start_date: string;
	end_date: string;
	total_days: number;
	timezone?: string | null;
	currency: string;
	travelers_count?: number | null;
	interests: string[];
	daily_plan: DayPlan[];
	logistics?: Logistics | null;
	trip_architecture?: TripArchitecture | null; // New optional field
	unique_bases?: string[]; // Cities visited in the trip
	meta: Meta;
};

// Strong typing for form values
export type BudgetLevel = 'shoestring' | 'moderate' | 'comfortable' | 'luxury';
export type Pace = 'relaxed' | 'balanced' | 'packed';
export type Transport = 'walk' | 'public_transit' | 'car' | 'train' | 'bike' | 'rideshare';

export interface ItineraryRequest {
	destination: string;
	start_date: string; // yyyy-mm-dd
	end_date?: string;
	duration_days?: number;
	interests?: string[];
	travelers_count?: number;
	budget_level?: BudgetLevel;
	pace?: Pace;
	language?: 'en';
	preferred_transport?: Transport[];
	// NEW
	home_currency?: string; // e.g., "GBP"
	max_daily_budget?: number; // in home_currency
	show_budget_details?: boolean; // Opt-in budget display
	arrival_city?: string; // Hybrid Powerhouse feature
	departure_city?: string; // Hybrid Powerhouse feature
	preferred_pattern?: 'single_base' | 'multi_hub' | 'linear'; // Trip pattern preference
}

// === SKELETON PREVIEW TYPES ===
export type HybridJobStatus = 'queued' | 'skeleton_ready' | 'filling' | 'done' | 'error';


export interface SkeletonTimeline {
	day_index: number;
	date: string;
	base_location: string;
	is_travel_day: boolean;
	travel_from?: string | null;
	travel_to?: string | null;
}

export interface SkeletonPreview {
	architecture: TripArchitecture;
	timeline: SkeletonTimeline[];
	unique_bases: string[];
}

export interface QualityAssessment {
	score: number;
	preview_mode: 'full' | 'text' | 'none';
	strengths: string[];
	issues: string[];
}

export interface HybridJobResponse {
	id: string;
	status: HybridJobStatus;
	skeleton?: SkeletonPreview | null;
	quality?: QualityAssessment | null;
	result?: ItineraryResponse | null;
	error?: string | null;
	updated_at: string;
}
