<script lang="ts">
	import LoadingOverlay from './LoadingOverlay.svelte';
	import { createEventDispatcher } from 'svelte';

	const dispatch = createEventDispatcher();

	/** Public API - backward compatibility */
	export let visible = false;
	export let backendState: 'idle' | 'queued' | 'running' | 'done' | 'error' = 'idle';
	export let totalMs = 180000; // 3 minutes for realistic backend timing
	export let holdCap = 96;
	export let finishMs = 1500;
	export let stageFractions = [0.15, 0.20, 0.25, 0.20, 0.15, 0.05];
	export let stageAnchors = [0, 18, 38, 58, 78, 92];
	export let titles = [
		'Consulting the Atlas…',
		'Finding the Hidden Gems…',
		'Plotting Your Journey…',
		'Chatting with the Locals (Figuratively!)…',
		'Balancing the Budget…',
		'Adding the Finishing Touches…'
	];
	export let subtexts = [
		'Laying out the maps for your destination.',
		'Scanning for festivals and secret viewpoints.',
		'Sketching the most delightful routes.',
		'Choosing cafés, culture and cozy corners.',
		'Making sure the numbers add up.',
		'Your adventure is almost ready!'
	];

	// Convert legacy format to new format
	$: stages = titles.map((title, index) => ({
		title,
		subtitle: subtexts[index] || ''
	}));

	function handleFinish() {
		dispatch('finish');
	}

	function handleCancel() {
		dispatch('cancel');
	}
</script>

<LoadingOverlay 
	{visible}
	{backendState}
	{totalMs}
	{holdCap}
	{finishMs}
	{stageFractions}
	{stageAnchors}
	{stages}
	title="Preparing your itinerary…"
	on:finish={handleFinish}
	on:cancel={handleCancel}
/>
