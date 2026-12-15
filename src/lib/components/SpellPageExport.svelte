<script lang="ts">
    import { onMount, tick } from 'svelte';
    import SpellCard from '$lib/components/SpellCard.svelte';
    import { get } from 'svelte/store';
    import { character_store } from '$lib/stores/character_store';

    const characterState = get(character_store);
    const spells: string[] = characterState.spells;

    // Tune these yourself
    const COLUMN_WIDTH = 1106;
    const COLUMN_HEIGHT = 1428;
    const GAP = 0; // vertical space between cards (px). Cards themselves should have no margin.
    const COLUMN_COUNT = 4;

    let measureEl: HTMLDivElement;

    let columns = $state<string[][]>(Array.from({ length: COLUMN_COUNT }, () => []));
    let overflow = $state<string[]>([]); // spells that didn't fit in any column
    let ready = $state(false);

    // Page 2 is needed if anything landed in column 3 or 4
    let needsPage2 = $derived(columns[2].length > 0 || columns[3].length > 0);

    onMount(async () => {
        await tick();                  // measuring cards are in the DOM
        await document.fonts.ready;    // fonts loaded, so text wraps correctly

        const heights = [...measureEl.children].map(
            (el) => el.getBoundingClientRect().height
        );

        const result: string[][] = Array.from({ length: COLUMN_COUNT }, () => []);
        const leftover: string[] = [];

        let col = 0;
        let used = 0;

        spells.forEach((spell, i) => {
            const h = heights[i];

            // Space this card needs: its height, plus a gap if it isn't first in the column
            const needed = used === 0 ? h : h + GAP;

            // Doesn't fit: move to next column (unless the column is empty, so a
            // too-tall card still gets placed rather than looping forever)
            if (used + needed > COLUMN_HEIGHT && used > 0) {
                col++;
                used = 0;
            }

            if (col >= COLUMN_COUNT) {
                leftover.push(spell);
                return;
            }

            result[col].push(spell);
            used += used === 0 ? h : h + GAP;
        });

        columns = result;
        overflow = leftover;
        ready = true;

        console.log('column spell counts:', result.map((c) => c.length));
        if (leftover.length) console.warn('Spells that did not fit:', leftover);
    });
</script>

<!-- Phase 1: hidden but still laid out, so heights are real.
     Must match the real column's width and gap exactly. -->
<div
    bind:this={measureEl}
    class="measure"
    style="width: {COLUMN_WIDTH}px; gap: {GAP}px;"
>
    {#each spells as spellName}
        <SpellCard spellNameProp={spellName} />
    {/each}
</div>

<!-- Phase 2: real columns, each one screenshotted separately -->
{#if ready}
    {#each columns as colSpells, i}
        <div
            class="spells-column"
            id="spells-column-{['one', 'two', 'three', 'four'][i]}"
            style="width: {COLUMN_WIDTH}px; height: {COLUMN_HEIGHT}px; gap: {GAP}px;"
        >
            {#each colSpells as spellName}
                <SpellCard spellNameProp={spellName} />
            {/each}
        </div>
    {/each}
{/if}

<style>
    .measure {
        position: absolute;
        left: -9999px;
        top: 0;
        visibility: hidden;   /* NOT display:none, which would measure as 0 */
        display: flex;
        flex-direction: column;
    }

    .spells-column {
        display: flex;
        flex-direction: column;
        overflow: hidden; /* keeps the screenshot to exactly the column area */
    }
</style>