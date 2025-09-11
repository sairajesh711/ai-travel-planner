<script lang="ts">
	import type { ItineraryResponse } from '../types';
	// Simple date formatting without external dependencies

	export let itinerary: ItineraryResponse;

	// Validate itinerary data
	$: isValid = itinerary && 
		itinerary.destination && 
		itinerary.daily_plan && 
		Array.isArray(itinerary.daily_plan) && 
		itinerary.daily_plan.length > 0;

	// Extract unique bases with stay information
	$: bases = isValid ? (() => {
		// First, try to use the unique_bases field if available
		if (itinerary.unique_bases && itinerary.unique_bases.length > 0) {
			const basesInfo: Record<string, any> = {};
			
			// Count nights and activities for each unique base
			itinerary.unique_bases.forEach(baseName => {
				const daysInBase = itinerary.daily_plan.filter(day => {
					// Check if base_location matches
					if (day.base_location === baseName) return true;
					
					// Check if any activity mentions this city
					return day.activities.some(activity => {
						// Check place names and addresses
						const placeMatch = activity.place?.name?.toLowerCase().includes(baseName.toLowerCase()) ||
							activity.place?.address?.toLowerCase().includes(baseName.toLowerCase());
						
						// Check activity titles
						const titleMatch = activity.title.toLowerCase().includes(baseName.toLowerCase());
						
						return placeMatch || titleMatch;
					});
				});
				
				if (daysInBase.length > 0) {
					const activities = new Set<string>();
					daysInBase.forEach(day => {
						day.activities.forEach(activity => {
							if (activity.category && activity.category !== 'transport') {
								activities.add(activity.category);
							}
						});
					});
					
					basesInfo[baseName] = {
						name: baseName,
						nights: daysInBase.length,
						firstDay: Math.min(...daysInBase.map(d => d.day_index)),
						lastDay: Math.max(...daysInBase.map(d => d.day_index)),
						activities: Array.from(activities)
					};
				}
			});
			
			// Only return if we found meaningful data
			if (Object.keys(basesInfo).length > 0) {
				return basesInfo;
			}
		}
		
		// Fallback: extract from daily_plan and activity locations
		return itinerary.daily_plan.reduce((acc, day) => {
			// Try to extract city name from various sources
			let baseLocation = day.base_location;
			
			if (!baseLocation) {
				// Look for city names in activity places
				for (const activity of day.activities) {
					if (activity.place?.address) {
						// Try to extract city from address
						const addressParts = activity.place.address.split(',');
						const cityCandidate = addressParts[addressParts.length - 2]?.trim();
						if (cityCandidate && cityCandidate.length > 2) {
							baseLocation = cityCandidate;
							break;
						}
					}
					if (activity.place?.name) {
						// Look for city patterns in place names
						const placeName = activity.place.name;
						const cityPatterns = ['Paris', 'Lyon', 'Nice', 'Marseille', 'Cannes', 'Monaco'];
						const foundCity = cityPatterns.find(city => placeName.includes(city));
						if (foundCity) {
							baseLocation = foundCity;
							break;
						}
					}
				}
			}
			
			// Look for city names in activity titles as last resort
			if (!baseLocation) {
				for (const activity of day.activities) {
					const titleWords = activity.title.split(' ');
					const cityPatterns = ['Paris', 'Lyon', 'Nice', 'Marseille', 'Cannes', 'Monaco', 'Bordeaux', 'Toulouse', 'Strasbourg'];
					const foundCity = cityPatterns.find(city => 
						titleWords.some(word => word.toLowerCase() === city.toLowerCase())
					);
					if (foundCity) {
						baseLocation = foundCity;
						break;
					}
				}
			}
			
			// Use destination as final fallback
			if (!baseLocation) {
				baseLocation = itinerary.destination;
			}
			
			if (!acc[baseLocation]) {
				acc[baseLocation] = {
					name: baseLocation,
					nights: 0,
					firstDay: day.day_index,
					lastDay: day.day_index,
					activities: []
				};
			}
			
			acc[baseLocation].nights++;
			acc[baseLocation].lastDay = Math.max(acc[baseLocation].lastDay, day.day_index);
			
			// Collect unique activity categories (exclude transport)
			day.activities.forEach(activity => {
				if (activity.category && 
					activity.category !== 'transport' && 
					!acc[baseLocation].activities.includes(activity.category)) {
					acc[baseLocation].activities.push(activity.category);
				}
			});
			
			return acc;
		}, {} as Record<string, any>);
	})() : {};

	// Extract travel days with transport details
	$: travelDays = isValid ? itinerary.daily_plan.filter(day => {
		// Look for travel days or days with significant transport activities
		return day.is_travel_day || 
			day.activities.some(activity => 
				activity.category === 'transport' || 
				(activity.travel_from_prev?.mode && 
				 ['train', 'flight', 'bus', 'ferry'].includes(activity.travel_from_prev.mode))
			);
	}).map(day => {
		// Find transport activities
		const transportActivity = day.activities.find(activity => 
			activity.category === 'transport' || 
			activity.travel_from_prev?.mode
		);
		
		return {
			date: day.date,
			dayIndex: day.day_index,
			destination: day.base_location || 'Next destination',
			transportMode: transportActivity?.travel_from_prev?.mode || 
				(transportActivity?.category === 'transport' ? 'transport' : 'unknown'),
			duration: transportActivity?.travel_from_prev?.duration_minutes,
			distance: transportActivity?.travel_from_prev?.distance_km,
			notes: day.notes || [],
			booking: transportActivity?.booking
		};
	}) : [];

	// Format date helper
	function formatDate(dateStr: string): string {
		try {
			const date = new Date(dateStr);
			return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
		} catch {
			return dateStr;
		}
	}

	// Get transport icon
	function getTransportIcon(mode: string): string {
		switch (mode) {
			case 'train': return '🚄';
			case 'flight': return '✈️';
			case 'bus': return '🚌';
			case 'car': return '🚗';
			case 'ferry': return '⛴️';
			default: return '🚊';
		}
	}

	// Get activity icon
	function getActivityIcon(category: string): string {
		switch (category) {
			case 'sightseeing': return '👁️';
			case 'museum': return '🏛️';
			case 'landmark': return '🏰';
			case 'food': return '🍽️';
			case 'coffee': return '☕';
			case 'bar': return '🍺';
			case 'nightlife': return '🌃';
			case 'shopping': return '🛍️';
			case 'nature': return '🌲';
			case 'beach': return '🏖️';
			case 'hike': return '🥾';
			case 'experience': return '✨';
			default: return '📍';
		}
	}

	// Check if booking is needed
	function needsBooking(mode: string, booking: any): boolean {
		return (mode === 'train' || mode === 'flight') && (!booking || !booking.confirmation_ref);
	}
</script>

{#if isValid}
<div class="trip-overview">
	<!-- Header -->
	<div class="overview-header">
		<h2 class="trip-title">{itinerary.destination}</h2>
		<div class="trip-meta">
			<span class="duration">{itinerary.total_days} days</span>
			<span class="dates">{formatDate(itinerary.start_date)} - {formatDate(itinerary.end_date)}</span>
			{#if itinerary.travelers_count && itinerary.travelers_count > 1}
				<span class="travelers">{itinerary.travelers_count} travelers</span>
			{/if}
		</div>
	</div>

	<!-- Places You'll Visit -->
	<section class="places-section">
		<h3 class="section-title">Places You'll Visit</h3>
		<div class="places-grid">
			{#each Object.values(bases) as base}
				<div class="place-card">
					<div class="place-header">
						<h4 class="place-name">{base.name}</h4>
						<div class="place-duration">
							{base.nights} night{base.nights !== 1 ? 's' : ''}
						</div>
					</div>
					
					{#if base.activities.length > 0}
						<div class="place-activities">
							{#each base.activities.slice(0, 4) as activity}
								<span class="activity-tag">
									<span class="activity-icon">{getActivityIcon(activity)}</span>
									{activity.replace('_', ' ')}
								</span>
							{/each}
							{#if base.activities.length > 4}
								<span class="activity-tag more">+{base.activities.length - 4} more</span>
							{/if}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- Travel Days -->
	{#if travelDays.length > 0}
		<section class="travel-section">
			<h3 class="section-title">Travel Days</h3>
			<div class="travel-timeline">
				{#each travelDays as travel}
					<div class="travel-card" class:needs-booking={needsBooking(travel.transportMode, travel.booking)}>
						<div class="travel-header">
							<div class="travel-icon">
								{getTransportIcon(travel.transportMode)}
							</div>
							<div class="travel-details">
								<div class="travel-date">{formatDate(travel.date)}</div>
								<div class="travel-route">
									To {travel.destination}
								</div>
							</div>
							{#if travel.duration}
								<div class="travel-duration">
									{Math.floor(travel.duration / 60)}h {travel.duration % 60}m
								</div>
							{/if}
						</div>

						{#if needsBooking(travel.transportMode, travel.booking)}
							<div class="booking-notice">
								<span class="booking-icon">⚠️</span>
								<span class="booking-text">
									{#if travel.transportMode === 'train'}
										Consider booking train tickets in advance
									{:else if travel.transportMode === 'flight'}
										Flight booking recommended
									{:else}
										Booking recommended
									{/if}
								</span>
							</div>
						{/if}

						{#if travel.notes.length > 0}
							<div class="travel-notes">
								{#each travel.notes as note}
									<p class="note">{note}</p>
								{/each}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Quick Stats -->
	<section class="stats-section">
		<div class="stats-grid">
			<div class="stat">
				<div class="stat-value">{Object.keys(bases).length}</div>
				<div class="stat-label">Base{Object.keys(bases).length !== 1 ? 's' : ''}</div>
			</div>
			<div class="stat">
				<div class="stat-value">{travelDays.length}</div>
				<div class="stat-label">Travel Day{travelDays.length !== 1 ? 's' : ''}</div>
			</div>
			<div class="stat">
				<div class="stat-value">
					{itinerary.daily_plan.reduce((sum, day) => sum + (day.activities?.length || 0), 0)}
				</div>
				<div class="stat-label">Activities</div>
			</div>
		</div>
	</section>
</div>
{/if}

<style>
	.trip-overview {
		background: white;
		border-radius: 16px;
		border: 1px solid rgba(0, 0, 0, 0.06);
		overflow: hidden;
		margin-bottom: 2rem;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}

	.overview-header {
		padding: 1.5rem;
		background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}

	.trip-title {
		font-size: 1.5rem;
		font-weight: 700;
		color: #1e293b;
		margin: 0 0 0.5rem 0;
	}

	.trip-meta {
		display: flex;
		gap: 1rem;
		align-items: center;
		font-size: 0.875rem;
		color: #64748b;
		flex-wrap: wrap;
	}

	.trip-meta span {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}

	.duration {
		font-weight: 600;
		color: #0f172a;
	}

	.section-title {
		font-size: 1.125rem;
		font-weight: 600;
		color: #1e293b;
		margin: 0 0 1rem 0;
		padding: 0 1.5rem;
		padding-top: 1.5rem;
	}

	.places-section {
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}

	.places-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 1rem;
		padding: 0 1.5rem 1.5rem;
	}

	.place-card {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		padding: 1rem;
		transition: all 0.2s ease;
	}

	.place-card:hover {
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
		transform: translateY(-1px);
	}

	.place-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.75rem;
	}

	.place-name {
		font-size: 1.125rem;
		font-weight: 600;
		color: #1e293b;
		margin: 0;
	}

	.place-duration {
		background: #0f172a;
		color: white;
		padding: 0.25rem 0.75rem;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 500;
	}

	.place-activities {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.activity-tag {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		background: white;
		border: 1px solid #e2e8f0;
		padding: 0.25rem 0.5rem;
		border-radius: 6px;
		font-size: 0.75rem;
		color: #64748b;
	}

	.activity-tag.more {
		background: #e2e8f0;
		border-color: #cbd5e1;
		color: #475569;
		font-weight: 500;
	}

	.activity-icon {
		font-size: 0.875rem;
	}

	.travel-section {
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}

	.travel-timeline {
		padding: 0 1.5rem 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.travel-card {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		padding: 1rem;
		transition: all 0.2s ease;
	}

	.travel-card.needs-booking {
		border-color: #f59e0b;
		background: #fffbeb;
	}

	.travel-header {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 0.5rem;
	}

	.travel-icon {
		font-size: 1.5rem;
		width: 2.5rem;
		height: 2.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		background: white;
		border: 1px solid #e2e8f0;
		border-radius: 8px;
	}

	.travel-details {
		flex: 1;
	}

	.travel-date {
		font-weight: 600;
		color: #1e293b;
		font-size: 0.875rem;
	}

	.travel-route {
		color: #64748b;
		font-size: 0.875rem;
	}

	.travel-duration {
		background: #e2e8f0;
		color: #475569;
		padding: 0.25rem 0.75rem;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 500;
	}

	.booking-notice {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: #fef3c7;
		border: 1px solid #f59e0b;
		border-radius: 8px;
		padding: 0.75rem;
		margin-top: 0.75rem;
	}

	.booking-icon {
		font-size: 1rem;
	}

	.booking-text {
		font-size: 0.875rem;
		color: #92400e;
		font-weight: 500;
	}

	.travel-notes {
		margin-top: 0.75rem;
		padding-top: 0.75rem;
		border-top: 1px solid #e2e8f0;
	}

	.note {
		margin: 0;
		font-size: 0.875rem;
		color: #64748b;
		font-style: italic;
	}

	.stats-section {
		padding: 1.5rem;
	}

	.stats-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1rem;
	}

	.stat {
		text-align: center;
		padding: 1rem;
		background: #f8fafc;
		border-radius: 12px;
		border: 1px solid #e2e8f0;
	}

	.stat-value {
		font-size: 1.5rem;
		font-weight: 700;
		color: #1e293b;
		margin-bottom: 0.25rem;
	}

	.stat-label {
		font-size: 0.75rem;
		color: #64748b;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 500;
	}

	/* Mobile responsive */
	@media (max-width: 640px) {
		.places-grid {
			grid-template-columns: 1fr;
		}

		.trip-meta {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.5rem;
		}

		.travel-header {
			flex-wrap: wrap;
		}

		.stats-grid {
			grid-template-columns: 1fr;
		}
	}
</style>