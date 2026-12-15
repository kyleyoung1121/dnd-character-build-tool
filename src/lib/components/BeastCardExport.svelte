<script lang="ts">
	import type { Beast } from '$lib/data/beasts/types';

	export let beast: Beast;
	export let isBeastMaster: boolean = false; // For Beast Master HP minimum rule

	const ABILITY_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'] as const;

	function getModifier(score: number): string {
		const mod = Math.floor((score - 10) / 2);
		return mod >= 0 ? `+${mod}` : `${mod}`;
	}

	function formatSpeed(): string {
		return Object.entries(beast.speed)
			.map(([type, value]) => {
				const typeLabel = type === 'walk' ? '' : type + ' ';
				return `${typeLabel}${value} ft.`;
			})
			.join(', ');
	}

	// Beast Master rule: minimum 12 HP for level 3 ranger
	$: displayedHP = isBeastMaster ? Math.max(beast.hit_points.average, 12) : beast.hit_points.average;
</script>

<div class="beast-card-wrapper">
	<div class="beast-card">
		<div class="card-content">
			<div class="beast-header">
				<div class="header-left">
					<div class="name-row">
						<h3 class="beast-name">{beast.name}</h3>
						<span class="beast-meta beast-size">{beast.size} {beast.type}</span>
					</div>
					<div class="speed-info">
						<strong>Speed:</strong> {formatSpeed()}
					</div>
				</div>

				<div class="header-right">
					<!-- Heart = Hit Points (first) -->
					<div class="stat-badge heart" title="Hit Points">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
						</svg>
						<span class="stat-value">{displayedHP}</span>
					</div>

					<!-- Shield = Armor Class (second) -->
					<div class="stat-badge shield" title="Armor Class">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
						</svg>
						<span class="stat-value">{beast.armor_class}</span>
					</div>
				</div>
			</div>

			<div class="ability-scores">
				{#each ABILITY_KEYS as key}
					<div class="ability">
						<span class="ability-name">{key}</span>
						<span class="ability-value">
							{beast.ability_scores[key]} ({getModifier(beast.ability_scores[key])})
						</span>
					</div>
				{/each}
			</div>

			{#if beast.proficiencies.length > 0}
				<div class="proficiencies">
					{#each beast.proficiencies as prof}
						<div class="proficiency-item">
							<strong>{prof.name}:</strong> {prof.text}
						</div>
					{/each}
				</div>
			{/if}

			{#if beast.abilities.length > 0}
				<div class="abilities-section">
					{#each beast.abilities as ability}
						<div class="ability-item">
							<strong>{ability.name}.</strong> {ability.text}
						</div>
					{/each}
				</div>
			{/if}

			{#if beast.actions.length > 0}
				<div class="actions-section">
					<h4 class="section-header">Actions</h4>
					{#each beast.actions as action}
						<div class="action-item">
							<strong>{action.name}.</strong> {action.text}
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.beast-card-wrapper {
		width: 50%;
	}

	.beast-card {
		/* ===== TUNING KNOBS ===== */

		/* Number position inside the heart / shield.
		   Negative = moves UP, positive = moves DOWN. */
		--heart-text-offset: -1.2rem;
		--shield-text-offset: -1.2rem;

		/* Space between the speed line and the first horizontal line */
		--header-bottom-space: 1rem;

		/* Space between the first horizontal line and the stat names (STR, DEX...) */
		--stats-top-space: 0.25rem;

		/* Space between the stat values and the second horizontal line */
		--stats-bottom-space: 2rem;

		/* ======================== */

		border: 2px solid var(--color-neutral-500);
		border-radius: var(--radius-lg);
		padding: 1.75rem;
		margin: 1.75rem;
		display: flex;
		flex-direction: column;
	}

	.card-content {
		flex: 1;
	}

	.beast-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-bottom: var(--header-bottom-space);
		margin: 0;
		gap: 1.25rem;
	}

	.header-left {
		flex: 1;
		min-width: 0;
	}

	.header-right {
		display: flex;
		gap: 0.75rem;
		flex-shrink: 0;
	}

	.name-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 1rem;
	}

	.beast-name {
		font-size: 3.1rem; /* unchanged */
		font-weight: bold;
		color: var(--color-neutral-800);
		margin: 0;
		line-height: 1.2;
	}

	.beast-meta {
		font-size: 2.3rem;
		line-height: 1.2;
		color: #666;
		font-style: italic;
	}

	.beast-size {
		text-transform: capitalize;
	}

	.speed-info {
		font-size: 2.3rem;
		line-height: 1.2;
		color: var(--color-neutral-800);
		margin-top: 0.125rem;
	}

	/* Outlined heart / shield badges */
	.stat-badge {
		position: relative;
		width: 5rem;
		height: 5rem;
		display: grid;
		place-items: center;
	}

	.stat-badge svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
		stroke: var(--color-primary-purple);
		stroke-width: 1.4;
		stroke-linejoin: round;
	}

	.stat-value {
		position: relative;
		color: var(--color-neutral-800);
		font-weight: bold;
		font-size: 2.0rem;
		line-height: 1;
	}

	/* Per-badge vertical nudge for the number (see tuning knobs above) */
	.heart .stat-value {
		transform: translateY(var(--heart-text-offset));
	}

	.shield .stat-value {
		transform: translateY(var(--shield-text-offset));
	}

	.ability-scores {
		display: flex;
		justify-content: space-around;
		padding-top: var(--stats-top-space);
		padding-bottom: var(--stats-bottom-space);
		border-bottom: 2px solid var(--color-primary-purple-light);
		margin: 0;
		gap: 0.5rem;
		width: 100%;
	}

	.ability {
		text-align: center;
		flex: 1;
		font-size: 2.3rem;
		line-height: 1.2; /* explicit, so inherited line-height doesn't add hidden space */
	}

	.ability-name {
		font-weight: bold;
		color: var(--color-neutral-800);
		display: block;
		margin-bottom: 0.125rem;
	}

	.ability-value {
		color: #333;
	}

	.proficiencies,
	.abilities-section,
	.actions-section {
		margin: 0.75rem 0;
	}

	.section-header {
		font-size: 2.5rem;
		font-weight: bold;
		color: var(--color-primary-purple-light);
		text-transform: uppercase;
		letter-spacing: 1px;
		margin: 0.5rem 0;
		border-bottom: 2px solid var(--color-primary-purple-light);
		padding-bottom: 0.5rem;
	}

	.proficiency-item,
	.ability-item,
	.action-item {
		margin: 0.6rem 0;
		font-size: 2.3rem;
		line-height: 1.4;
	}

	strong {
		color: var(--color-neutral-800);
	}
</style>