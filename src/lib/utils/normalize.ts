// Skeleton normalization utility for rich backend structure
export function normalizeSkeleton(anyPayload: any) {
	const raw = anyPayload ?? {};
	
	
	// The skeleton object comes directly, not nested under .skeleton
	// Extract base_allocation from trip_structure (where backend puts it)
	const baseAllocation = raw.trip_structure?.base_allocation || [];
	const travelDays = raw.trip_structure?.travel_days || [];
	const architecture = raw.trip_structure?.architecture || raw.architecture || { pattern: 'single_base' };
	const uniqueBases = raw.trip_structure?.unique_bases || raw.unique_bases || [];
	
	return {
		// Legacy compatibility
		architecture: architecture,
		timeline: extractTimelineFromBaseAllocation(baseAllocation, travelDays),
		unique_bases: uniqueBases,
		
		// Rich new structure - this is what the template needs
		base_allocation: Array.isArray(baseAllocation) ? baseAllocation : [],
		travel_days: Array.isArray(travelDays) ? travelDays : [],
		trip_summary: raw.trip_structure?.trip_summary || {},
		version: raw.trip_structure?.version || 1,
		locked: raw.trip_structure?.locked || false
	};
}

// Convert base_allocation + travel_days into legacy timeline format for compatibility
function extractTimelineFromBaseAllocation(baseAllocation: any[], travelDays: any[]) {
	if (!Array.isArray(baseAllocation)) return [];
	
	const timeline: any[] = [];
	let currentDay = 1;
	
	baseAllocation.forEach((base, index) => {
		// Add nights for this base
		for (let night = 0; night < (base.nights || 1); night++) {
			timeline.push({
				day_number: currentDay++,
				base_location: base.city,
				is_travel_day: false,
				sequence: base.sequence
			});
		}
		
		// Add travel day if there's a next destination
		const travelDay = travelDays?.find(td => td.from_city === base.city);
		if (travelDay) {
			timeline.push({
				day_number: travelDay.day_number,
				base_location: travelDay.to_city,
				is_travel_day: true,
				from_city: travelDay.from_city,
				to_city: travelDay.to_city,
				transport_mode: travelDay.transport_mode,
				estimated_hours: travelDay.estimated_hours
			});
		}
	});
	
	return timeline.sort((a, b) => (a.day_number || 0) - (b.day_number || 0));
}

// Storytelling helpers for emotional journey experience
export function getAdventureHook(city: string, rationale?: string): string {
	const hooks: Record<string, string> = {
		'Marrakech': "Your gateway to Morocco's soul",
		'Fes': "Step back 1,000 years",
		'Fez': "Step back 1,000 years", // Alternative spelling
		'Casablanca': "Morocco meets the Atlantic",
		'Rabat': "Where royal history lives",
		'Meknes': "The Versailles of Morocco",
		'Chefchaouen': "The blue pearl of the Rif",
		'Tangier': "Gateway between two worlds",
		'Essaouira': "Windswept coastal magic",
		'Ouarzazate': "Hollywood of the desert"
	};
	
	return hooks[city] || rationale || `Discover the essence of ${city}`;
}

export function getExperienceTeases(city: string): string[] {
	const teases: Record<string, string[]> = {
		// Morocco
		'Marrakech': ["Atlas Mountains at your doorstep", "Vibrant souks and royal palaces", "Sunset from Jemaa el-Fnaa"],
		'Fes': ["World's oldest university", "Labyrinthine medina adventures", "Master craftsmen at work"],
		'Fez': ["World's oldest university", "Labyrinthine medina adventures", "Master craftsmen at work"],
		'Casablanca': ["Art Deco architecture", "Hassan II Mosque grandeur", "Perfect departure point"],
		'Rabat': ["Royal palaces and gardens", "Kasbah of the Udayas", "Modern capital charm"],
		'Meknes': ["Imperial stables and granaries", "Bab Mansour gate", "Peaceful imperial city"],
		'Chefchaouen': ["Blue-washed mountain town", "Rif Mountains hiking", "Artisan workshops"],
		'Tangier': ["Strait of Gibraltar views", "Literary history walks", "Cave of Hercules"],
		'Essaouira': ["Atlantic breeze and ramparts", "Fresh seafood by the harbor", "Argan oil cooperatives"],
		'Ouarzazate': ["Sahara Desert gateway", "Film studio visits", "Kasbahs and oases"],
		
		// Spain
		'Barcelona': ["Gaudí's architectural masterpieces", "Gothic Quarter wandering", "Mediterranean beaches"],
		'Madrid': ["World-class art museums", "Royal Palace grandeur", "Vibrant tapas culture"],
		'Granada': ["Alhambra palace complex", "Andalusian architecture", "Flamenco performances"],
		'Seville': ["Cathedral and Giralda tower", "Alcázar royal palace", "Traditional flamenco shows"],
		'Valencia': ["City of Arts and Sciences", "Paella birthplace", "Mediterranean coastline"],
		'Bilbao': ["Guggenheim Museum", "Basque culinary traditions", "Industrial heritage tours"],
		'San Sebastian': ["World-renowned pintxos bars", "Stunning La Concha beach", "International film festival"],
		
		// France
		'Paris': ["Iconic landmarks and museums", "Café culture experiences", "Seine river walks"],
		'Lyon': ["Renaissance architecture", "Gourmet dining capital", "Silk district exploration"],
		'Nice': ["French Riviera glamour", "Mediterranean promenades", "Art and culture scene"],
		'Bordeaux': ["World-class wine regions", "18th-century architecture", "Garonne riverfront"],
		
		// Italy
		'Rome': ["Ancient ruins and history", "Vatican City treasures", "Authentic Roman cuisine"],
		'Florence': ["Renaissance art masterpieces", "Architectural marvels", "Tuscan countryside access"],
		'Venice': ["Canal city romance", "St. Mark's Square", "Murano glass workshops"],
		'Milan': ["Fashion and design capital", "Gothic cathedral splendor", "Aperitivo culture"],
		
		// Portugal
		'Lisbon': ["Historic tram rides", "Fado music evenings", "Pastéis de nata tastings"],
		'Porto': ["Port wine cellars", "Azulejo tile art", "Douro river cruises"],
		
		// United Kingdom
		'London': ["Royal palaces and history", "World-class museums", "Vibrant pub culture"],
		'Edinburgh': ["Medieval Old Town", "Festival city atmosphere", "Scottish Highland access"],
		
		// Germany
		'Berlin': ["Cold War history", "Vibrant arts scene", "Beer garden culture"],
		'Munich': ["Bavarian traditions", "Beer halls and gardens", "Alpine mountain access"],
		
		// Netherlands
		'Amsterdam': ["Canal ring UNESCO site", "World-class museums", "Cycling culture"],
		
		// Generic fallbacks by region
		'Generic-Europe': ["Historic city centers", "Local culinary specialties", "Cultural landmarks"]
	};
	
	return teases[city] || [`Explore ${city}'s local culture`, `Discover ${city}'s hidden gems`, `Experience authentic ${city} life`];
}

export function getDestinationEmoji(city: string): string {
	const emojis: Record<string, string> = {
		// Morocco
		'Marrakech': '🏔️',
		'Fes': '🏛️',
		'Fez': '🏛️',
		'Casablanca': '🌊',
		'Rabat': '👑',
		'Meknes': '🏰',
		'Chefchaouen': '💙',
		'Tangier': '🌅',
		'Essaouira': '🏰',
		'Ouarzazate': '🏜️',
		
		// Spain
		'Barcelona': '🏛️',
		'Madrid': '👑',
		'Granada': '🕌',
		'Seville': '💃',
		'Valencia': '🥘',
		'Bilbao': '🏛️',
		'San Sebastian': '🏖️',
		
		// France
		'Paris': '🗼',
		'Lyon': '🍽️',
		'Nice': '🌅',
		'Bordeaux': '🍷',
		
		// Italy
		'Rome': '🏛️',
		'Florence': '🎨',
		'Venice': '🚤',
		'Milan': '👗',
		
		// Portugal
		'Lisbon': '🚋',
		'Porto': '🍷',
		
		// United Kingdom
		'London': '👑',
		'Edinburgh': '🏰',
		
		// Germany
		'Berlin': '🧱',
		'Munich': '🍺',
		
		// Netherlands
		'Amsterdam': '🚲'
	};
	
	return emojis[city] || '🌟';
}

export function getJourneyTransition(travel: any): string {
	if (!travel) return '';
	
	const mode = travel.transport_mode?.toLowerCase();
	const hours = travel.estimated_hours;
	const toCity = travel.to_city;
	
	if (mode === 'bus') {
		return `🚌 Scenic ${hours}h journey to ${toCity}`;
	}
	if (mode === 'train') {
		return `🚂 High-speed rail to ${toCity} (${hours}h)`;
	}
	if (mode === 'flight' || mode === 'plane') {
		return `✈️ Quick flight to ${toCity}`;
	}
	if (mode === 'car' || mode === 'drive') {
		return `🚗 Road trip to ${toCity} (${hours}h)`;
	}
	
	return `🗺️ Journey to ${toCity} (${hours}h)`;
}

export function getDayRange(base: any, baseIndex: number, allBases?: any[]): string {
	if (!base.nights) return `Day ${baseIndex + 1}`;
	
	// Calculate start day based on sequence or previous bases
	let startDay = 1;
	
	if (allBases && base.sequence) {
		// Calculate based on all previous bases in sequence
		startDay = allBases
			.filter(b => b.sequence < base.sequence)
			.reduce((total, b) => total + (b.nights || 1), 1);
	} else {
		// Fallback: estimate based on index
		startDay = baseIndex * 3 + 1; // Rough estimate
	}
	
	if (base.nights === 1) {
		return `Day ${startDay}`;
	}
	
	return `Days ${startDay}-${startDay + base.nights - 1}`;
}

export function getExcitementMessage(progress: number, context?: any): string {
	if (progress < 20) return "Mapping your perfect route through imperial cities...";
	if (progress < 35) return "Finding that magical riad with mountain views...";
	if (progress < 50) return "Discovering hidden artisan workshops in ancient medinas...";
	if (progress < 65) return "Securing the best rooftop terrace for sunset tagine...";
	if (progress < 80) return "Adding those perfect moments between the must-sees...";
	if (progress < 95) return "Weaving your story together with local insider tips...";
	return "Adding those final touches that make it uniquely yours...";
}