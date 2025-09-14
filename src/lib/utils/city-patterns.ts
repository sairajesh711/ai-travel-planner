// City patterns for location detection
export const FRENCH_CITIES = [
	'Paris',
	'Lyon', 
	'Nice',
	'Marseille',
	'Cannes',
	'Monaco',
	'Bordeaux',
	'Toulouse', 
	'Strasbourg'
] as const;

export const MAJOR_FRENCH_CITIES = [
	'Paris',
	'Lyon',
	'Nice', 
	'Marseille',
	'Cannes',
	'Monaco'
] as const;

// Helper function to find city in text
export function findCityInText(text: string, cities: readonly string[] = FRENCH_CITIES): string | undefined {
	return cities.find(city => text.includes(city));
}