<script lang="ts">
	import GridShell from '../layout/GridShell.svelte';
	import Artwork from '../layout/Artwork.svelte';
	import { reveal, revealPresets } from '$lib/actions/reveal';
</script>

<!-- Demo of the new design system -->
<GridShell artwork="/images/travel-sketch.jpg" enableParallax={true} contentWidth="normal">
	
	<!-- Typography Demo -->
	<section class="demo-section" use:reveal={revealPresets.hero}>
		<h1 class="display">Atlas Draft</h1>
		<p class="subtitle">Travel planning with personality</p>
		
		<div class="stagger-fade">
			<h2>Typography Scale</h2>
			<h3>Heading Three</h3>
			<h4>Heading Four</h4>
			<h5>Heading Five</h5>
			<h6>Heading Six</h6>
			<p class="prose">This is body text using our Inter font with optimal line spacing for readability.</p>
			<p class="handwriting">This is handwriting text for notes and personal touches.</p>
		</div>
	</section>

	<!-- Button System Demo -->
	<section class="demo-section" use:reveal={revealPresets.forms}>
		<h2>Button System</h2>
		
		<div class="button-grid">
			<button class="btn btn-primary">Primary Action</button>
			<button class="btn btn-secondary">Secondary</button>
			<button class="btn btn-tertiary">Tertiary</button>
			<button class="btn btn-ghost">Ghost Button</button>
		</div>
		
		<div class="button-grid">
			<button class="btn btn-success btn-sm">Success Small</button>
			<button class="btn btn-warning">Warning</button>
			<button class="btn btn-danger btn-lg">Danger Large</button>
		</div>
		
		<div class="btn-group">
			<button class="btn btn-secondary">Left</button>
			<button class="btn btn-secondary">Center</button>
			<button class="btn btn-secondary">Right</button>
		</div>
	</section>

	<!-- Form System Demo -->
	<section class="demo-section" use:reveal={revealPresets.forms}>
		<h2>Journal-Style Forms</h2>
		
		<div class="form-section">
			<div class="form-section-header">
				<h3 class="form-section-title">
					✈️ Travel Details
				</h3>
				<p class="form-section-subtitle">Tell us about your journey</p>
			</div>
			
			<div class="field-group">
				<label class="field-label required" for="destination">Destination</label>
				<input 
					class="field-input" 
					type="text" 
					id="destination" 
					placeholder="Where would you like to go?"
				/>
			</div>
			
			<div class="field-row">
				<div class="field-group">
					<label class="field-label required" for="start-date">Start Date</label>
					<input class="field-input" type="date" id="start-date" />
				</div>
				<div class="field-group">
					<label class="field-label" for="end-date">
						End Date
						<span class="field-optional">(optional)</span>
					</label>
					<input class="field-input" type="date" id="end-date" />
				</div>
			</div>
			
			<div class="field-group">
				<label class="field-label" for="notes">Travel Notes</label>
				<textarea 
					class="field-textarea" 
					id="notes" 
					placeholder="Any special requirements or preferences..."
				></textarea>
			</div>
		</div>
	</section>

	<!-- Animation Demo -->
	<section class="demo-section">
		<h2>Animation System</h2>
		
		<div class="animation-demos">
			<div class="card hover-lift" use:reveal={{ direction: 'left', delay: 0 }}>
				<h4>Hover Lift</h4>
				<p class="caption">Hover to see micro-interaction</p>
			</div>
			
			<div class="card hover-glow" use:reveal={{ direction: 'up', delay: 200 }}>
				<h4>Hover Glow</h4>
				<p class="caption">Gentle focus glow effect</p>
			</div>
			
			<div class="card hover-float" use:reveal={{ direction: 'right', delay: 400 }}>
				<h4>Hover Float</h4>
				<p class="caption">Subtle floating animation</p>
			</div>
		</div>
		
		<div class="skeleton-demo" use:reveal={{ direction: 'up', delay: 600 }}>
			<h4>Loading States</h4>
			<div class="skeleton skeleton-text"></div>
			<div class="skeleton skeleton-text"></div>
			<div class="skeleton skeleton-text"></div>
		</div>
	</section>

</GridShell>

<style>
	.demo-section {
		margin-bottom: var(--space-16);
		padding: var(--space-8) 0;
	}
	
	.button-grid {
		display: flex;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
		flex-wrap: wrap;
	}
	
	.animation-demos {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--space-4);
		margin-bottom: var(--space-8);
	}
	
	.card {
		background: var(--surface);
		border: var(--card-border);
		border-radius: var(--card-radius);
		padding: var(--card-padding);
		transition: all var(--duration-normal) var(--ease-out);
	}
	
	.card h4 {
		margin-bottom: var(--space-2);
		color: var(--accent);
	}
	
	.skeleton-demo {
		max-width: 400px;
	}
	
	.skeleton-demo h4 {
		margin-bottom: var(--space-4);
		color: var(--muted);
	}
	
	/* Mobile responsiveness */
	@media (max-width: 640px) {
		.demo-section {
			margin-bottom: var(--space-8);
		}
		
		.button-grid {
			flex-direction: column;
		}
		
		.animation-demos {
			grid-template-columns: 1fr;
		}
	}
</style>