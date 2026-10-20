import { base } from '$app/paths';
import type { SpeciesData } from '$lib/data/types/SpeciesData';
import type { FeaturePrompt } from '$lib/data/types/Features';

// Ability Score Choice Prompt
const abilityScoreChoicePrompt: FeaturePrompt = {
	name: 'Ability Score Increase',
	id: 'stout_halfling_ability_score',
	description: {
		blocks: [
			{ type: 'text', text: 'Your Dexterity score increases by 2, and your Constitution score increases by 1.' },
		]
	},
	source: 'stout_halfling',
	effects: [
		{
			target: 'dexterity',
			action: 'modify',
			value: 2
		},
		{
			target: 'constitution',
			action: 'modify',
			value: 1
		}
	]
};

export const stoutHalfling: SpeciesData = {
	name: 'Stout Halfling',
	image: base + '/species_icons/stout_halfling.jpg',
	description: `
		Stout halflings are hardy and resilient, often living in rugged environments. 
		They are nimble and lucky, with a natural resistance to poison.
	`,
	abilityScoreIncrease: '+2 Dexterity, +1 Constitution',
	speed: '25 ft.',
	size: 'Small',
	knownLanguages: ['Common', 'Halfling'],
	speciesFeatures: [
		abilityScoreChoicePrompt,
		{
			name: 'Speed',
			id: 'stout_halfling_speed',
			description: {
				blocks: [
					{ type: 'text', text: 'Your base walking speed is 25 feet.' },
				]
			},
			source: 'stout_halfling',
			effects: [{ target: 'speed', action: 'set', value: '25 ft.' }]
		},
		{
			name: 'Lucky',
			id: 'stout_halfling_lucky',
			description: {
				blocks: [
					{ type: 'text', text: 'When you roll a 1 on the d20 for an attack roll, ability check, or saving throw,  				you can reroll the die and must use the new roll.' },
				]
			},
			source: 'stout_halfling',
			effects: [{ target: 'features', action: 'add', value: 'Lucky' }]
		},
		{
			name: 'Brave',
			id: 'stout_halfling_brave',
			description: {
				blocks: [
					{ type: 'text', text: 'You have advantage on saving throws against being frightened.' },
				]
			},
			source: 'stout_halfling',
			effects: [{ target: 'features', action: 'add', value: 'Brave' }]
		},
		{
			name: 'Halfling Nimbleness',
			id: 'lightfoot_halfling_nimbleness',
			description: {
				blocks: [
					{ type: 'text', text: 'You can move through the space of any creature that is of a size larger than yours.' },
				]
			},
			source: 'lightfoot_halfling',
			importance: 'minor',
			effects: [{ target: 'features', action: 'add', value: 'Halfling Nimbleness' }]
		},
		{
			name: 'Stout Resilience',
			id: 'stout_halfling_resilience',
			description: {
				blocks: [
					{ type: 'text', text: 'You have advantage on saving throws against poison, and you have resistance against poison damage.' },
				]
			},
			source: 'stout_halfling',
			effects: [{ target: 'features', action: 'add', value: 'Stout Resilience' }]
		},
		{
			name: 'Languages',
			id: 'lightfoot_halfling_languages',
			description: {
				blocks: [
					{type: 'text', text: 'You can speak, read, and write Common and Halfling. The Halfling language isn’t secret, but halflings are loath to share it with others. They write very little, so they don\'t have a rich body of literature. Their oral tradition, however, is very strong. Almost all halflings speak Common to converse with the people in whose lands they dwell or through which they are traveling.'}
				]
			},
			source: 'lightfoot_halfling',
			effects: [
				{ target: 'languages', action: 'add', value: 'Common'},
				{ target: 'languages', action: 'add', value: 'Halfling'},
			]
		}
	]
};