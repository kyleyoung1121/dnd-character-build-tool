/**
 * PDF Generator Service
 * 
 * This service loads the blank PDF template and fills it with character data
 */

import { PDFDocument, rgb, StandardFonts, PDFForm, PDFFont, numberToString, TextAlignment, newlineChars, componentsToColor, PDFPage } from 'pdf-lib';
import { PAGE_1_FIELDS, PAGE_2_FIELDS, PDF_CONFIG } from './character-sheet-config';
import fontkit from '@pdf-lib/fontkit';
import type { CharacterSheetData } from './character-data-mapper';
import { formatSpells } from './character-data-mapper';
import type { FieldConfig, TextAreaConfig } from './character-sheet-config';
import { beasts } from '$lib/data/beasts/index';
import { spells, getSpellAccessForCharacter, type Spell } from '$lib/data/spells';
import { formatFeatureForPDF, formatFeaturesForPDF } from '$lib/data/features/feature-data';
import { druid } from '$lib/data/classes/druid';
import { get } from 'svelte/store';
import { character_store, hasBeastAccess, getBeastTabName } from '$lib/stores/character_store';
import { detectSpellLimitViolations } from '$lib/stores/conflict_detection';
import html2canvas from "html2canvas";
import BeastCard from '$lib/components/BeastCard.svelte';

/**
 * Load the blank PDF template from static folder
 */

async function loadTemplate(templateKey: string): Promise<PDFDocument> {	
	if (!PDF_CONFIG.templatePaths.has(templateKey)) {
		throw new Error(`PDF template not found`);
	}

	let response: any;
	let templatePath = PDF_CONFIG.templatePaths.get(templateKey)
	if (templatePath) {
		response = await fetch(templatePath);
	}
	if (!response.ok) {
		throw new Error(`Failed to load PDF template: ${response.statusText}`);
	}
	const arrayBuffer = await response.arrayBuffer();

	return await PDFDocument.load(arrayBuffer)
}

async function loadFontBuffer(fontNumber: number): Promise<ArrayBuffer> {
	if (fontNumber < 0 || fontNumber > PDF_CONFIG.fontPaths.length - 1) {
		throw new Error(`PDF font number out of range`);
	}
	
	const response = await fetch(PDF_CONFIG.fontPaths[fontNumber]);
	if (!response.ok) {
		throw new Error(`Failed to load PDF font: ${response.statusText}`);
	}
	const arrayBuffer = await response.arrayBuffer();
	return arrayBuffer
}

function fillFormField(form: any, fieldName: string, value: string, fontSize?: number, textAlignment?: TextAlignment) {
	form.getTextField(fieldName).setText(value);
	// if (fontSize) {
	// 	form.getTextField(fieldName).setFontSize(fontSize);
	// }
	// if (textAlignment) {
	// 	form.getTextField(fieldName).setAlignment(textAlignment);
	// }
}

async function fillRadioField(form: any, fieldName: string, bubbleName: string) {
	const radioGroup = form.getRadioGroup(fieldName);
	radioGroup.select(bubbleName);
	form.defaultUpdateAppearances();

}

async function fillFrontPage(
	page: any,
	data: CharacterSheetData,
	font: any,
	boldFont: any,
	italicFont: any,
	hasShield: boolean
) {
	
	const form = page.getForm();
	
	// - - - - -
	// Info Box
	fillFormField(form, 'class_info', data.class, 12);
	fillFormField(form, 'subclass_info', data.subclass, 12);
	fillFormField(form, 'species_info', data.species, 12);
	fillFormField(form, 'background_info', data.background, 12);

	// Attach the player's library to their name
	let playerNameWithLibrary = '';
	if (data.playerName && data.library) {
		if (data.library === 'N/A') {
			playerNameWithLibrary = data.playerName	
		} else {
			playerNameWithLibrary = data.playerName + ' (' + data.library + ')';
		}
	}
	// If the total name is shorter than 30 characters, pad it with spaces
	// this ensures that the auto font size doesn't become very large in cases of short names
	playerNameWithLibrary = playerNameWithLibrary.padEnd(30, ' ')

	fillFormField(form, 'player_info', playerNameWithLibrary);
	fillFormField(form, 'character_name', data.characterName.padEnd(30, ' '));

	// - - - - -
	// Stats
	fillFormField(form, 'str_mod', data.abilityScores.strength.modifier);
	fillFormField(form, 'dex_mod', data.abilityScores.dexterity.modifier);
	fillFormField(form, 'con_mod', data.abilityScores.constitution.modifier);
	fillFormField(form, 'int_mod', data.abilityScores.intelligence.modifier);
	fillFormField(form, 'wis_mod', data.abilityScores.wisdom.modifier);
	fillFormField(form, 'cha_mod', data.abilityScores.charisma.modifier);

	fillFormField(form, 'str_stat', data.abilityScores.strength.score);
	fillFormField(form, 'dex_stat', data.abilityScores.dexterity.score);
	fillFormField(form, 'con_stat', data.abilityScores.constitution.score);
	fillFormField(form, 'int_stat', data.abilityScores.intelligence.score);
	fillFormField(form, 'wis_stat', data.abilityScores.wisdom.score);
	fillFormField(form, 'cha_stat', data.abilityScores.charisma.score);

	// - - - - -
	// Battle Stats

	if (hasShield) {
		fillFormField(form, 'armor_class', String(Number(data.armorClass) - 2));
		fillFormField(form, 'armor_class_shield', data.armorClass);
	} else {
		
		fillFormField(form, 'armor_class', data.armorClass);
	}
	fillFormField(form, 'initiative', data.initiative);
	fillFormField(form, 'speed', data.speed);
	fillFormField(form, 'health', '/' + data.hitPointMaximum);

	// - - - - -
	// Saving Throws
	fillFormField(form, 'str_save', data.savingThrows.strength, 13, TextAlignment.Right);
	fillFormField(form, 'dex_save', data.savingThrows.dexterity, 13, TextAlignment.Right);
	fillFormField(form, 'con_save', data.savingThrows.constitution, 13, TextAlignment.Right);
	fillFormField(form, 'int_save', data.savingThrows.intelligence, 13, TextAlignment.Right);
	fillFormField(form, 'wis_save', data.savingThrows.wisdom, 13, TextAlignment.Right);
	fillFormField(form, 'cha_save', data.savingThrows.charisma, 13, TextAlignment.Right);

	const bubbleFillChar = '•';

	if (data.savingThrowProficiencies.strength) {fillFormField(form, 'str_save_bubble', bubbleFillChar);}
	if (data.savingThrowProficiencies.dexterity) {fillFormField(form, 'dex_save_bubble', bubbleFillChar);}
	if (data.savingThrowProficiencies.constitution) {fillFormField(form, 'con_save_bubble', bubbleFillChar);}
	if (data.savingThrowProficiencies.intelligence) {fillFormField(form, 'int_save_bubble', bubbleFillChar);}
	if (data.savingThrowProficiencies.wisdom) {fillFormField(form, 'wis_save_bubble', bubbleFillChar);}
	if (data.savingThrowProficiencies.charisma) {fillFormField(form, 'cha_save_bubble', bubbleFillChar);}

	// - - - - -
	// Skills
	let skills = [
		'acrobatics',
		'animal_handling',
		'arcana',
		'athletics',
		'deception',
		'history',
		'insight',
		'intimidation',
		'investigation',
		'medicine',
		'nature',
		'perception',
		'performance',
		'persuasion',
		'religion',
		'sleight_of_hand',
		'stealth',
		'survival',
	]

	for (let i = 0; i < skills.length; i++) {
		fillFormField(form, skills[i], data.skills[skills[i]], 13, TextAlignment.Right);
		const characterSkills = data.characterReference.skills
		if (characterSkills) {
			characterSkills.forEach((element) => {
				const adjustedString = element.replaceAll(' ', '_').toLowerCase()
				if (adjustedString == skills[i]) {
					fillFormField(form, skills[i] + '_bubble', bubbleFillChar);
				}
			});
		}
	}

	// - - - - -
	// Attacks & Spellcasting
	let attacks_names: string[] = [];
	let attacks_to_hit: string[] = [];
	let attacks_damage: string[] = [];
	let attacks_notes: string[] = [];

	data.attacks.forEach((attack, index) => {
		if (index < PAGE_1_FIELDS.attacks.length) {
			attacks_names.push(attack.name);
			let attackBonusString = attack.bonus;

			if (data.features.includes('Archery Fighting Style')) {
				// This only applies to weapons that are ranged
				if (attack.properties.some((property) => property.toLowerCase().includes('range'))) {
					try {
						const bonusSignString = attack.bonus.substring(0,1)
						const bonusValueString = attack.bonus.substring(1); 

						// Attack bonus should never be negative, but still account for it
						let attackBonus = Number(bonusValueString);
						if (bonusSignString == '-') {
							attackBonus *= -1;
						}

						// Increase by two for Archery Fighting Style
						attackBonus += 2;

						if (attackBonus >= 0) {
							attackBonusString = '+' + String(attackBonus);
						} else {
							attackBonusString = '-' + String(attackBonus*-1);
						}

					} catch {}
				}
			}

			attacks_to_hit.push('d20 ' + attackBonusString.substring(0,1) + ' ' + attackBonusString.substring(1));

			attacks_damage.push(attack.damage);
			
			let build_attacks_notes = "";
			let properties_blacklist = ["Ammunition", "Heavy", "Loading"];
			for (let i = 0; i < attack.properties.length; i++) {
				if (!properties_blacklist.includes(attack.properties[i])) {
					build_attacks_notes += attack.properties[i] + ", ";
				}
			}
			// Trim away the final trailing comma and space
			if (build_attacks_notes.length > 2) {
				build_attacks_notes = build_attacks_notes.slice(0, build_attacks_notes.length - 2)
			}
			attacks_notes.push(build_attacks_notes);
		}
	});

	let attacks_names_string: string = "";
	let AttacksToHitString: string = "";
	let attacks_damage_string: string = "";
	let attacks_notes_string: string = "";
	for (let i = 0; i < attacks_names.length; i++) {
		attacks_names_string += attacks_names[i] + '\n';
		AttacksToHitString += attacks_to_hit[i] + '\n';
		attacks_damage_string += attacks_damage[i] + '\n';
		attacks_notes_string += attacks_notes[i] + '\n';
	}

	// Go through all damage cantrips and add to the appropriate array
	if (data.spells) {

		let damageCantrips: Spell[];
		damageCantrips = data.spells.filter(spell => {
			if (spell.level == 0 && spell.tags) {
				return (spell.tags.includes('SpellAttack')) || (spell.tags.includes('SpellSave'))
			}
		})

		if (damageCantrips.length >= 1) {
			attacks_names_string += '\n';
			AttacksToHitString += '\n';
			attacks_damage_string += '\n';
			attacks_notes_string += '\n';
		}

		for (let i = 0; i < damageCantrips.length; i++) {
			// Cantrip name
			attacks_names_string += damageCantrips[i].name + '\n';

			let spellStats = findSpellStats(data);

			let spellAttack = (await spellStats).spellAttack;
			let spellSaveDC = (await spellStats).spellSave;

			if (!spellAttack) {spellAttack = '+0'}
			if (!spellSaveDC) {spellSaveDC = '12'}

			let cantripTags = damageCantrips[i].tags
			// Spell Attack cantrips: format like 'd20 + 5'
			if (cantripTags && cantripTags.includes('SpellAttack')) {
				AttacksToHitString += 'd20 ' + spellAttack.substring(0,1) + ' ' + spellAttack.substring(1) + '\n';
			// Spell Save cantrips: format like 'DC 12'
			} else if (cantripTags && cantripTags.includes('SpellSave')) {
				// TODO: Add spell save type (DC 10 WHAT? DC 10 WIS)
				let saveType = '';
				if (damageCantrips[i].description.toLowerCase().includes('strength')) {
					saveType = ' STR';
				} else if (damageCantrips[i].description.toLowerCase().includes('dexterity')) {
					saveType = ' DEX';
				} else if (damageCantrips[i].description.toLowerCase().includes('constitution')) {
					saveType = ' CON';
				} else if (damageCantrips[i].description.toLowerCase().includes('intelligence')) {
					saveType = ' INT';
				} else if (damageCantrips[i].description.toLowerCase().includes('wisdom')) {
					saveType = ' WIS';
				} else if (damageCantrips[i].description.toLowerCase().includes('charisma')) {
					saveType = ' CHA';
				} 

				AttacksToHitString += 'DC ' + spellSaveDC + saveType + '\n';
			// If something goes wrong, still increment our newline spacing
			} else {
				AttacksToHitString += '\n';
			}

			// Cantrip damage & type
			if (damageCantrips[i].quickReferenceStats && damageCantrips[i].quickReferenceStats?.get('damage')) {
				attacks_damage_string += damageCantrips[i].quickReferenceStats?.get('damage') + '\n';
			} else {
				attacks_damage_string += '\n';
			}

			// Cantrip Notes
			if (damageCantrips[i].quickReferenceStats && damageCantrips[i].quickReferenceStats?.get('properties')) {
				let cantripNotes = damageCantrips[i].quickReferenceStats?.get('properties') + '\n';
				if (data.characterReference.feats?.includes("Spell Sniper")) {
					// Double the range of ranged spell attacks
					if (damageCantrips[i].tags?.includes('SpellAttack')) {
						const spellRangeValue = cantripNotes.match(/\d+/);
						
						if (spellRangeValue && spellRangeValue[0]) {
							cantripNotes = cantripNotes.replace(String(spellRangeValue[0]), String(Number(spellRangeValue[0]) * 2));
						}
					}
				}

				attacks_notes_string += cantripNotes;
			} else {
				attacks_notes_string += '\n';
			}
		}
	}

	fillFormField(form, 'attacks_names', attacks_names_string, 10.5);
	fillFormField(form, 'attacks_to_hit', AttacksToHitString, 10.5);
	fillFormField(form, 'attacks_damage', attacks_damage_string, 10.5);
	fillFormField(form, 'attacks_notes', attacks_notes_string, 10.5);
	
	// - - - - -
	// Core Actions
	let core_actions: string[] = []
	let core_bonus_actions: string[] = []
	let core_other: string[] = []
	
	// Check for any automatic spells
	let autoSpells: string[] = []

	let actionBoxHasSpell: boolean = false;

	switch(data.class) {
		case 'Barbarian':
			core_actions.push('Attack');
			core_actions.push('Reckless Attack');
			core_bonus_actions.push('Rage');
			
			if (data.features.includes('Eagle Totem Warrior')) {
				core_bonus_actions.push('Dash');
			}

			if (data.features.includes('Frenzy')) {
				core_bonus_actions.push('Frenzy Attack');
			}
			break;

		case 'Bard':
			core_actions.push('Spellcasting');
			core_actions.push('Attack');
			core_bonus_actions.push('Bardic Inspiration');

			if (data.features.includes('Cutting Words')) {
				core_other.push('Cutting Words');
			}
			break;
			
		case 'Cleric':
			core_actions.push('Attack');
			core_actions.push('Spellcasting');
			core_actions.push('Channel Divinity');

			if (data.features.includes('Blessing of the Trickster')) {
				core_actions.push('Blessing of the Trickster')
			}

			if (data.features.includes('War Priest')) {
				core_bonus_actions.push('War Priest Attack');
			}

			if (data.features.includes('Warding Flare')) {
				core_other.push('Warding Flare');
			}

			if (data.features.includes('Wrath of the Storm')) {
				core_other.push('Wrath of the Storm');
			}

			if (data.subclass?.includes('Life')) {
				autoSpells.push('Spiritual Weapon');
			}

			if (data.subclass?.includes('War')) {
				autoSpells.push('Divine Favor');
				autoSpells.push('Shield of Faith');
				autoSpells.push('Magic Weapon');
				autoSpells.push('Spiritual Weapon');
			}
			break;

		case 'Druid':
			let isCircleOfMoon = data.subclass?.includes('Moon')
			core_actions.push('Spellcasting');
			if (!isCircleOfMoon) {core_actions.push('Wildshape');}
			core_actions.push('Attack');

			if (isCircleOfMoon) {
				core_bonus_actions.push('Wildshape');
				core_bonus_actions.push('Wildshape Heal');
			}

			if (data.subclass?.includes('Coast')) {
				autoSpells.push('Misty Step*');
			}
			break;

		case 'Fighter':
			core_actions.push('Attack');
			core_bonus_actions.push('Second Wind');
			core_other.push('Action Surge');

			if (data.subclass?.includes('Eldritch Knight')) {
				core_actions.push('Spellcasting');
				core_bonus_actions.push('Summon Weapon');
			}

			// Add any of these feature actions that the player has
			let fighterFeatureActions = ['Disarming Attack', 'Goading Attack', 'Lunging Attack', 'Maneuvering Attack', 'Menacing Attack', 'Precision Attack', 'Pushing Attack', 'Sweeping Attack', 'Trip Attack', 'Distracting Strike', "Commander's Strike"];
			let fighterFeatureBonusActions = ['Feinting Attack', 'Rally'];
			let fighterFeatureOther = ['Protection Fighting Style', 'Parry', 'Evasive Footwork', 'Riposte'];

			for (let i = 0; i < fighterFeatureActions.length; i++) {
				if (data.features.filter(feature => {return feature == fighterFeatureActions[i]}).length) {
					core_actions.push(fighterFeatureActions[i]);
				}
			}
			for (let i = 0; i < fighterFeatureBonusActions.length; i++) {
				if (data.features.filter(feature => {return feature == fighterFeatureBonusActions[i]}).length) {
					core_bonus_actions.push(fighterFeatureBonusActions[i]);
				}
			}
			for (let i = 0; i < fighterFeatureOther.length; i++) {
				if (data.features.filter(feature => {return feature == fighterFeatureOther[i]}).length) {
					core_other.push(fighterFeatureOther[i]);
				}
			}
			break;
			
		case 'Monk':
			core_actions.push('Attack');
			core_bonus_actions.push('Unarmed Strike');
			core_bonus_actions.push('Flurry of Blows');
			core_bonus_actions.push('Patient Defense');
			core_bonus_actions.push('Step of the Wind');
			core_other.push('Deflect Missiles');

			if (data.subclass?.includes('Shadow')) {
				core_actions.push('Shadow Arts');
			}

			if (data.subclass?.includes('Four Elements')) {
				core_actions.push('Elemental Attunement');
				core_actions.push('Elemental Disciplines');
			}
			break;
		
		case 'Paladin':
			core_actions.push('Attack');
			core_actions.push('Spellcasting');
			core_other.push('Smite');

			// Add any of these feature actions that the player has
			let paladinFeatureActions = ['Sacred Weapon', "Nature's Wrath", 'Abjure Enemy', 'Turn the Unholy', 'Turn the Faithless'];
			let paladinFeatureBonusActions = ['Vow of Enmity'];
			let paladinFeatureOther = ['Protection Fighting Style'];

			for (let i = 0; i < paladinFeatureActions.length; i++) {
				if (data.features.filter(feature => {return feature == paladinFeatureActions[i]}).length) {
					core_actions.push(paladinFeatureActions[i]);
				}
			}
			for (let i = 0; i < paladinFeatureBonusActions.length; i++) {
				if (data.features.filter(feature => {return feature == paladinFeatureBonusActions[i]}).length) {
					core_bonus_actions.push(paladinFeatureBonusActions[i]);
				}
			}
			for (let i = 0; i < paladinFeatureOther.length; i++) {
				if (data.features.filter(feature => {return feature == paladinFeatureOther[i]}).length) {
					core_other.push(paladinFeatureOther[i]);
				}
			}

			if (data.subclass?.includes('Devotion')) {
				autoSpells.push('Sanctuary');
			}

			if (data.subclass?.includes('Ancients')) {
				autoSpells.push('Ensnaring Strike');
			}

			if (data.subclass?.includes('Vengeance')) {
				autoSpells.push("Hunter's Mark");
			}
			break;

		case 'Ranger':
			core_actions.push('Attack', 'Spellcasting', 'Primeval Awareness');
			
			if (data.subclass?.includes('Beast Master')) {
				core_actions.push('Beast Action');
			}
			
			// Add any of these feature actions that the player has
			let rangerFeatureOther = ['Giant Killer', 'Horde Breaker', 'Colossus Slayer'];
			for (let i = 0; i < rangerFeatureOther.length; i++) {
				if (data.features.filter(feature => {return feature == rangerFeatureOther[i]}).length) {
					core_other.push(rangerFeatureOther[i]);
				}
			}
			break;
			
		case 'Rogue':
			core_actions.push('Sneak Attack');
			core_bonus_actions.push('Dash');
			core_bonus_actions.push('Disengage');
			core_bonus_actions.push('Hide');

			if (data.subclass?.includes('Thief')) {
				core_bonus_actions.push('Fast Hands');
			}
			if (data.subclass?.includes('Arcane Trickster')) {
				core_actions.push('Spellcasting');
			}
			break;
		
		case 'Sorcerer':
			core_actions.push('Spellcasting');
			core_actions.push('Attack');

			// Add any of these feature actions that the player has
			let sorcererFeatureBonusActions = ['Quickened Spell'];
			let sorcererFeatureOther = ['Careful Spell', 'Distant Spell', 'Empowered Spell', 'Extended Spell', 'Heightened Spell', 'Subtle Spell', 'Twinned Spell'];

			for (let i = 0; i < sorcererFeatureBonusActions.length; i++) {
				if (data.features.filter(feature => {return feature == sorcererFeatureBonusActions[i]}).length) {
					core_bonus_actions.push(sorcererFeatureBonusActions[i]);
				}
			}
			for (let i = 0; i < sorcererFeatureOther.length; i++) {
				if (data.features.filter(feature => {return feature == sorcererFeatureOther[i]}).length) {
					core_other.push(sorcererFeatureOther[i]);
				}
			}

			if (data.features.includes('Tides of Chaos')) {
				core_other.push('Tides of Chaos');
			}
			break;

		case 'Warlock':
			core_actions.push('Spellcasting');
			core_actions.push('Attack');

			if (data.features.includes('Fey Presence')) {
				core_actions.push('Fey Presence');
			}

			if (data.features.includes('Pact of the Chain')) {
				core_actions.push('Familiar Attack');
			}

			if (data.features.includes('Pact of the Blade')) {
				core_actions.push('Create Pact Weapon');
			}

			let warlockInvocationActions = ['Armor of Shadows', 'Beast Speech', 'Detect Magic', 'Fiendish Vigor', 'Gaze of Two Minds', 'Disguise Self', 'Misty Visions', 'Thief of Five Fates']
			for (let i = 0; i < warlockInvocationActions.length; i++) {
				if (data.features.filter(feature => {return feature == warlockInvocationActions[i]}).length) {
					core_actions.push(warlockInvocationActions[i] + '*');
				}
			}
			break;
			
		case 'Wizard':
			core_actions.push('Spellcasting');
			core_actions.push('Attack');

			if (data.features.includes('Minor Conjuration')) {
				core_actions.push('Minor Conjuration');
			}

			if (data.features.includes('Hypnotic Gaze')) {
				core_actions.push('Hypnotic Gaze');
			}

			if (data.features.includes('Portent')) {
				core_other.push('Portent');
			}
			break;
	}

	switch(data.species.trim()) {
		case 'Dragonborn':
			core_actions.push('Breath Weapon');
			break;
		case 'Dark Elf (Elf)':
			core_actions.push('Drow Magic');
			break;
		case 'Rock Gnome (Gnome)':
			core_other.push('Tinker');
			break;
		case 'Tiefling':
			autoSpells.push('Hellish Rebuke');
			break;
	}

	// Core actions, bonus actions, other, from Variant Human's Feats
	if (data.characterReference.feats?.includes("Defensive Duelist")) {
		core_other.push("Defensive Duelist");
	}
	if (data.characterReference.feats?.includes("Charger")) {
		core_actions.push("Dash (Charger)")
		core_bonus_actions.push("Attack/Shove (Charger)");
	}
	if (data.characterReference.feats?.includes("Crossbow Expert")) {
		core_bonus_actions.push("Hand Crossbow (Feat)");
	}
	if (data.characterReference.feats?.includes("Grappler")) {
		core_actions.push("Grapple");
		core_actions.push("Pin (Grappler Feat)");
	}
	if (data.characterReference.feats?.includes("Healer")) {
		core_actions.push("Healer's Kit Heal");
	}
	if (data.characterReference.feats?.includes("Lucky")) {
		core_other.push("Lucky Reroll (Feat)");
	}
	if (data.characterReference.feats?.includes("Mage Slayer")) {
		core_other.push("Mage Slayer Attack");
	}
	if (data.characterReference.feats?.includes("Mobile")) {
		core_actions.push("Dash (Mobile)");
	}
	if (data.characterReference.feats?.includes("Polearm Master")) {
		core_bonus_actions.push("Polearm Attack");
	}
	if (data.characterReference.feats?.includes("Shield Master")) {
		core_bonus_actions.push("Shield Master Shove");
	}
	if (data.characterReference.feats?.includes("Tavern Brawler")) {
		core_bonus_actions.push("Tavern Brawler Grapple");
	}

	// Check for if the user has weapons that can be dual wielded
	if (hasDualWieldWeapons(data)) {
		core_bonus_actions.push("Dual Wield Attack");
	}

	// Check for spells (bonus action & reaction casting only)
	const allBonusActionSpells = [
		'Compelled Duel', 
		'Divine Favor', 
		'Expeditious Retreat', 
		'Flame Blade',
		'Hail of Thorns', 
		'Healing Word',
		'Hex',
		"Hunter's Mark",
		'Magic Weapon',
		'Misty Step', 
		'Sanctuary',
		'Searing Smite',
		'Shield of Faith',
		'Shillelagh', 
		'Spiritual Weapon',
		'Thunderous Smite', 
		'Wrathful Smite', 
	];

	const allReactionSpells = [
		'Feather Fall',
		'Hellish Rebuke',
		'Shield',
	];

	let selectedBonusActionSpells = [];
	let selectedReactionSpells = [];

	for (let i = 0; i < allBonusActionSpells.length; i++) {
		if (data.spells.filter(spell => {return spell.name == allBonusActionSpells[i]}).length) {
			selectedBonusActionSpells.push(allBonusActionSpells[i] + '*');
		}
	}
	for (let i = 0; i < allReactionSpells.length; i++) {
		if (data.spells.filter(spell => {return spell.name == allReactionSpells[i]}).length) {
			selectedReactionSpells.push(allReactionSpells[i] + '*');
		}
	}

	for (let i = 0; i < autoSpells.length; i++) {
		// Add any auto spells that are bonus actions
		if (allBonusActionSpells.includes(autoSpells[i])) {
			selectedBonusActionSpells.push(autoSpells[i] + '*');
		
		// Add any auto spells that are reactions
		} else if (allReactionSpells.includes(autoSpells[i])) {
			selectedReactionSpells.push(autoSpells[i] + '*');
		}
	}

	selectedBonusActionSpells.sort();
	selectedReactionSpells.sort();

	core_bonus_actions.push(...selectedBonusActionSpells);
	core_other.push(...selectedReactionSpells);

	let core_actions_string = core_actions.join(",\n");
	let core_bonus_actions_string = core_bonus_actions.join(",\n");
	let core_reactions_string = core_other.join(",\n");

	if (selectedBonusActionSpells.length > 0 || selectedReactionSpells.length > 0 || autoSpells.length > 0) {

		const bonus_actions_length = core_bonus_actions.length;
		const bonus_action_blanks = 11 - bonus_actions_length;
		if (bonus_action_blanks > 0) {
			for (let i = 0; i < bonus_action_blanks; i++) {
				core_bonus_actions_string += '\n';
			}
			core_bonus_actions_string += '\n*(See Spells Page)';	
		}
	}

	fillFormField(form, 'core_actions', core_actions_string, 10.5);
	fillFormField(form, 'core_bonus_actions', core_bonus_actions_string, 10.5);
	fillFormField(form, 'core_reactions', core_reactions_string, 10.5);

	form.flatten()
}


function chunk(input: string, chunkSize: number) {
	let re = new RegExp(String.raw`([\S\s]{1,${chunkSize}})`, "g");
	return input.match(re)
}

// Get chunks of up to X characters. Each chunk should roll any cut-off words to the next chunk.
function chunkLinesWordBumped(input: string, chunkSizeMax: number) {
	let chunks: string[] = [];
	let startIndex = 0;
	let endIndex = 0;

	function chunksPush(input: string) {
		chunks.push(input.trim());
	}

	// Loop until we are done processing
	while (endIndex != input.length-1) {

		// Progress X characters forward, but do not go out of bounds
		endIndex += chunkSizeMax;

		// Check for our bold tag, since it shouldnt count towards characters per line
		if (input.substring(startIndex, endIndex+1).includes('<bold:>')) {
			endIndex += 7;
		}

		// If we reach the end of this string right away, we can capture the rest in one chunk now
		if (endIndex > input.length-1) {
			endIndex = input.length-1
			chunksPush(input.substring(startIndex, endIndex+1));
			break;
		}

		// If the character after this chunk is a space, we are good. Add this chunk.
		if (input[endIndex] == ' ') {
			chunksPush(input.substring(startIndex, endIndex));
			startIndex = endIndex;
		}

		// Otherwise, we are likely cutting some word in half.
		else {
			// Back track endIndex until we find a space or until we have backtracked all of the way to startIndex
			while (endIndex > startIndex && !(input[endIndex] == ' ')) {
				endIndex--;
			}
			// If we failed to find a space, we are forced to cut this very long word.
			if (endIndex == startIndex) {
				endIndex += chunkSizeMax;
				chunksPush(input.substring(startIndex, endIndex));
				startIndex = endIndex;
			
			// Otherwise, we found a space! We can add everything up to and including that space into this chunk
			} else {
				// in this state, endIndex is pointing at the final character of this chunk, when usually, it is pointing one after.
				endIndex += 1
				if (endIndex > input.length-1) {endIndex = input.length-1}
				chunksPush(input.substring(startIndex, endIndex));
				startIndex = endIndex;
			}
		}
	}

	return chunks;
}

function processLayeredColumns(input: string, charactersPerRow: number) {
	
	let linesUsed = 0;
	let newLineSplit = input.split('\n');

	let boldLayer = "";
	let plainLayer = "";
	
	for (let i = 0; i < newLineSplit.length; i++) {
		let charLimitSplit = chunkLinesWordBumped(newLineSplit[i], charactersPerRow);``
		if (!charLimitSplit) {continue;}
		for (let j = 0; j < charLimitSplit.length; j++) {
			if (charLimitSplit[j].includes('<bold:>')) {
				boldLayer += charLimitSplit[j].substring(7) + '\n';
				plainLayer += '\n';
				linesUsed++;
				
			} else {
				boldLayer += '\n';
				plainLayer += charLimitSplit[j] + '\n';
				linesUsed++;
			}
		}
	}

	return {
		'plainLayer': plainLayer, 'boldLayer': boldLayer, 'linesUsed': linesUsed,
	};
}

function hasDualWieldWeapons(data: CharacterSheetData): boolean {
	// Check for if the user has weapons that can be dual wielded
	const hasDualWielder = data.characterReference.feats?.includes("Dual Wielder")
	let countLightWeapons = 0;
	for (let i = 0; i < data.attacks.length; i++) {
		if (data.attacks[i].properties.includes('Light')) {
			countLightWeapons += 1;
		}
	}
	if (countLightWeapons >= 2 || (hasDualWielder && countLightWeapons >= 1 && data.attacks.length >= 2)) {
		return true;
	}
	return false;
}

function hasBasicThievesTools(data: CharacterSheetData): boolean {
	if (data.class == 'Rogue' && !data.features.includes(`Expertise: Thieves' Tools`)) {
		return true;
	}
	return false;
}

function hasAdvancedDualWield(data: CharacterSheetData) {
	const hasDualWieldFeat = data.features.includes('Dual Wielder');
	const hasTwoWeaponFighting = data.features.includes('Two-Weapon Fighting Style');
	return hasDualWieldFeat || hasTwoWeaponFighting;
}

async function fillFeaturesPage(
	page: any,
	data: CharacterSheetData,
	font: any,
	boldFont: any,
	italicFont: any
) {
	const form = page.getForm()

	const charactersPerRow = 56;
	const maxLinesPerColumn = 65;

	let featuresCopy = [...data.features]
	
	if (hasDualWieldWeapons(data)) {
		if (hasAdvancedDualWield(data)) {
			featuresCopy.push('Dual Wield Attack (Basic Rules)');
		} else {
			featuresCopy.push('Dual Wield Attack');
		}
	}

	if (hasBasicThievesTools(data)) {
		featuresCopy.push(`Thieves' Tools`);
	}

	let featureContent = formatFeaturesForPDF(featuresCopy, data.characterReference, 'all');

	let columnOneContent = '';
	let columnOneBoldContent = '';
	let columnTwoContent = '';
	let columnTwoBoldContent = '';

	let lineCount = 0;

	// Iterate through feature chunks (entire features separated by a blank line)
	let featureChunks = featureContent.split('\n\n');
	for (let i = 0; i < featureChunks.length; i++) {	
		const layeredColumnsProcessed = processLayeredColumns(featureChunks[i] + '\n\n', charactersPerRow);

		if (lineCount + layeredColumnsProcessed.linesUsed <= maxLinesPerColumn) {
			lineCount += layeredColumnsProcessed.linesUsed;
			columnOneContent += layeredColumnsProcessed.plainLayer;
			columnOneBoldContent += layeredColumnsProcessed.boldLayer;
		}

		else {
			lineCount += layeredColumnsProcessed.linesUsed;
			columnTwoContent += layeredColumnsProcessed.plainLayer;
			columnTwoBoldContent += layeredColumnsProcessed.boldLayer;
		}
	}

	let fontSize = 10;

	fillFormField(form, 'column_one', columnOneContent, fontSize);
	fillFormField(form, 'column_two', columnTwoContent, fontSize);

	
	fillFormField(form, 'column_one_back', columnOneBoldContent, fontSize);
	form.getTextField('column_one_back').updateAppearances(boldFont);
	fillFormField(form, 'column_two_back', columnTwoBoldContent, fontSize);
	form.getTextField('column_two_back').updateAppearances(boldFont);

	form.flatten()
}


async function fillEquipmentPage(
	page: any,
	data: CharacterSheetData,
	font: any,
	boldFont: any,
	italicFont: any
) {
	const form = page.getForm()

	let packTextRaw = '';
	let packTextFormatted = '';
	let remainingText = '';

	// Check for any packs, which we will display separately. Assume packs always come first.
	if (data.equipment.includes('pack') && data.equipment.includes('(includes:') && data.equipment.includes(')')) {
		packTextRaw = data.equipment.substring(0, data.equipment.lastIndexOf(')')+1);
		remainingText = data.equipment.substring(data.equipment.lastIndexOf(')')+1);

		// Pack Name: all text, up to the string 'pack'
		packTextFormatted += packTextRaw.substring(0, packTextRaw.indexOf('pack')+4) + ':\n';
		
		// Pack Contents: starts after 'includes:' and ends before the final ')'
		let packContents = packTextRaw.substring(packTextRaw.indexOf('includes: ')+10, packTextRaw.length-1).split(', ');

		// Format each pack item, adding bullet point, and capitalizing the first character
		for (let i = 0; i < packContents.length; i++) {
			packTextFormatted += '•  ' + packContents[i].charAt(0).toUpperCase() + packContents[i].slice(1) + '\n';
		}
		
		// For all other equipement add a bullet point and new line to each item
		if (remainingText[0] == '\n') {
			remainingText = remainingText.substring(1);
		}
	}

	if (packTextFormatted) {
		fillFormField(form, 'top_left_text', packTextFormatted + '\n' + remainingText);
	} else {

		let equipmentSplit = data.equipment.split('\n')
		let equipmentSplitBulleted: string[] = []
		for (let i = 0; i < equipmentSplit.length; i++) {
			equipmentSplitBulleted.push('•  ' + equipmentSplit[i]);
		}

		fillFormField(form, 'top_left_text', equipmentSplitBulleted.join('\n'));
	}

	let languagesText = ''
	for (let i = 0; i < data.characterReference.languages.length; i++) {
		languagesText += '•  ' + data.characterReference.languages[i] + '\n';
	}
	fillFormField(form, 'top_right_text', languagesText);

	form.flatten()
}


// Original working version of fillBeastsPage(). This version fills the pdf template columns.
async function fillBeastsPage(
	doc: PDFDocument,
	data: CharacterSheetData,
	font: any,
	boldFont: any,
	italicFont: any
) {
	doc.getForm().flatten();

	const elementToPrint = document.getElementById('beast-page-export');
	
	if (elementToPrint) {
		// Convert HTML element into data URL
		const dataURL = (await html2canvas(elementToPrint)).toDataURL("image/png");

		// Embed Data URL into PDF
		const pngImageBytes = await fetch(dataURL).then((res) => res.arrayBuffer());

		const page = doc.getPage(0);
		const pngImage = await doc.embedPng(pngImageBytes);

		page.drawImage(pngImage, {
			x: 28,
			y: 28,
			width: 556,
			height: 720,
		});
	}
}


async function findSpellStats(data: CharacterSheetData): Promise<{
	spellAttack: string | undefined; 
	spellSave: string | undefined;
}> {
	const characterReference = data.characterReference
	let spellAbilityMod = undefined;

	function setAbilityMod(ability: number | null) {
		if (ability) {
			spellAbilityMod = Math.floor(((ability - 10) / 2))
		}
	}

	switch (characterReference.class) {
		// CHARISMA based
		case 'Bard':
		case 'Paladin':
		case 'Sorcerer':
		case 'Warlock':
			setAbilityMod(characterReference.charisma);
			break;
		
		// WISDOM based
		case 'Cleric':
		case 'Druid':
		case 'Ranger':
			setAbilityMod(characterReference.wisdom);
			break;
		
		// WISDOM based (must be Way of Shadow or Four Elements)
		case 'Monk':
			if (characterReference.subclass && ['Way of Shadow', 'Way of the Four Elements'].includes(characterReference.subclass)) {
				setAbilityMod(characterReference.wisdom);
			}
			break;
		
		// WISDOM based (must be Totem Warrior)
		// TODO: Consider having totem warrior have no casting ability
		case 'Barbarian':
			if (characterReference.subclass == 'Totem Warrior') {
				setAbilityMod(characterReference.wisdom);
			}
			break;

		// INTELLIGENCE based
		case 'Wizard':
			setAbilityMod(characterReference.intelligence);
			break;
		
		// INTELLIGENCE based (Must be Eldritch Knight)
		case 'Fighter':
			if (characterReference.subclass == 'Eldritch Knight') {
				setAbilityMod(characterReference.intelligence);
			}
			break;
		
		// INTELLIGENCE based (Must be Arcane Trickster)
		case 'Rogue':
			if (characterReference.subclass == 'Arcane Trickster') {
				setAbilityMod(characterReference.intelligence);
			}
			break;
	}

	// If no primary source for spellcasting is found, also check the character's species (or sub species)
	if (spellAbilityMod == undefined) {
		let speciesToCheck = characterReference.race;
		if (characterReference.subrace) speciesToCheck = characterReference.subrace;

		switch (speciesToCheck) {
			case 'High Elf':
				setAbilityMod(characterReference.intelligence);
				break;

			case 'Dark Elf':
				setAbilityMod(characterReference.charisma);
				break;

			case 'Forest Gnome':
				setAbilityMod(characterReference.intelligence);
				break;

			case 'Tiefling':
				setAbilityMod(characterReference.charisma);
				break;

			case 'Variant Human':
				const magicInitiateRegex = /Magic Initiate (.+) \(/;
				let magicInitiateClass: string | undefined = undefined
				let isSpellSniper = false

				// Check each feature for relevant Feats
				data.features.map((feature: string) => {
					// Check for Magic Initiate
					const regexResults = feature.match(magicInitiateRegex);
					if (regexResults?.length && (regexResults?.length >= 2)) {
						magicInitiateClass = regexResults[1];
					}

					// Check for Spell Sniper
					if (feature == 'Spell Sniper') {
						isSpellSniper = true;
					}
				});

				// If the user has Magic Initiate (and no primary spellcasting), assign the relevant mod to the type of Magic Intiate
				if (magicInitiateClass) {
					switch (magicInitiateClass) {
						case 'Bard':
						case 'Sorcerer':
						case 'Warlock':
							setAbilityMod(characterReference.charisma);
							break;

						case 'Cleric':
						case 'Druid':
							setAbilityMod(characterReference.wisdom);
							break;

						case 'Wizard':
							setAbilityMod(characterReference.intelligence);
							break;
					}

				// If the user has Spell Sniper (and no primary spellcasting), assign the best mod relevant to that spell
				} else if (isSpellSniper) {
					let firstSpell: Spell | undefined;
					if (data.spells.length >= 1) {
						firstSpell = data.spells[0];
					}
					switch (firstSpell?.name) {
						case 'Chill Touch':
							// CHA, INT
							setAbilityMod(Math.max(characterReference.charisma || 0, characterReference.intelligence || 0));
							break;

						case 'Eldritch Blast':
							// CHA
							setAbilityMod(characterReference.charisma);
							break;

						case 'Fire Bolt':
							// CHA, INT
							setAbilityMod(Math.max(characterReference.charisma || 0, characterReference.intelligence || 0));
							break;

						case 'Produce Flame':
							// WIS
							setAbilityMod(characterReference.wisdom);
							break;

						case 'Ray of Frost':
							// CHA, INT
							setAbilityMod(Math.max(characterReference.charisma || 0, characterReference.intelligence || 0));
							break;

						case 'Shocking Grasp':
							// CHA, INT
							setAbilityMod(Math.max(characterReference.charisma || 0, characterReference.intelligence || 0));
							break;

						case 'Thorn Whip':
							// WIS
							setAbilityMod(characterReference.wisdom);
							break;
					}
				}
				break;
		}
	}

	if (spellAbilityMod == undefined) {
		return {
			spellAttack: undefined,
			spellSave: undefined,
		}
	}

	// If the mod is positive (or zero), we need to manually add a plus (pre adjust by 2, since we are adding 2 from prof.)
	let spellAttackString = spellAbilityMod >= -2 ? '+' : '';
	spellAttackString += String(spellAbilityMod + 2)

	let spellSaveString = String(10 + spellAbilityMod)
	
	return {
		spellAttack: spellAttackString,
		spellSave: spellSaveString,
	}
}


const COLUMN_IDS = [
	'spells-column-one',
	'spells-column-two',
	'spells-column-three',
	'spells-column-four'
];

// Where columns go on a spell page, in PDF points.
// The aspect ratio of SLOT_W:SLOT_H must match COLUMN_WIDTH:COLUMN_HEIGHT in
// SpellPageExport, or the images will be squished.
const SLOT_W = 553;
const SLOT_H = 714;
const SLOT_X = [26, 306];
const SLOT_Y = 0;

// SpellPageExport renders its columns only after measuring, so wait for them
async function waitForSpellColumns(timeoutMs = 5000): Promise<HTMLElement[]> {
	const start = performance.now();
	while (!document.getElementById(COLUMN_IDS[COLUMN_IDS.length - 1])) {
		if (performance.now() - start > timeoutMs) {
			throw new Error('Spell columns were not rendered in time');
		}
		await new Promise((r) => setTimeout(r, 50));
	}
	return COLUMN_IDS.map((id) => document.getElementById(id) as HTMLElement);
}

async function columnToPngBytes(column: HTMLElement): Promise<ArrayBuffer> {
	const canvas = await html2canvas(column, { backgroundColor: null, scale: 2 });
	return fetch(canvas.toDataURL('image/png')).then((res) => res.arrayBuffer());
}

// Draw up to two columns onto a spell page
async function drawColumnsOnPage(
	pdfDoc: any, // the PDFDocument that owns the page (pagesData[n].page)
	columns: HTMLElement[] // one or two column elements
) {
	const page = pdfDoc.getPage(0);

	for (let i = 0; i < columns.length; i++) {
		// Skip empty columns so we never embed a blank image
		if (columns[i].children.length === 0) continue;

		const bytes = await columnToPngBytes(columns[i]);
		const img = await pdfDoc.embedPng(bytes);

		page.drawImage(img, {
			x: SLOT_X[i],
			y: SLOT_Y,
			width: SLOT_W,
			height: SLOT_H
		});
	}
}


async function fillSpellsPage(
	data: CharacterSheetData,
	pagesData: {
		page: any,
		font: any,
		boldFont: any,
		italicFont: any
	}[]
): Promise<boolean> {

	let spellStats = findSpellStats(data);

	let spellAttack = (await spellStats).spellAttack;
	let spellSave = (await spellStats).spellSave;

	const columns = await waitForSpellColumns();

	// Page 2 is needed if column 3 or 4 has any spells
	const pageTwoUsed =
		columns[2].children.length > 0 || columns[3].children.length > 0;

	// html2canvas can render blank for elements far off-screen, so move the
	// wrapper into view (behind everything) just while capturing
	const wrapper = document.getElementById('spell-page-export') as HTMLElement;
	const originalStyle = wrapper.getAttribute('style') ?? '';
	wrapper.setAttribute('style', 'position: fixed; top: 0; left: 0; z-index: -1;');

	try {
		// Spells Page One: columns 1 and 2
		if (pagesData[0] && pagesData[0].page) {
			const form1 = pagesData[0].page.getForm();
			fillFormField(form1, 'spell_attack', spellAttack || '+0');
			fillFormField(form1, 'spell_save_dc', spellSave || '12');
			form1.flatten();

			await drawColumnsOnPage(pagesData[0].page, [columns[0], columns[1]]);
		}

		// Spells Page Two: columns 3 and 4, only if used
		if (pageTwoUsed && pagesData[1] && pagesData[1].page) {
			const form2 = pagesData[1].page.getForm();
			fillFormField(form2, 'spell_attack', spellAttack || '+0');
			fillFormField(form2, 'spell_save_dc', spellSave || '12');
			form2.flatten();

			await drawColumnsOnPage(pagesData[1].page, [columns[2], columns[3]]);
		}
	} finally {
		wrapper.setAttribute('style', originalStyle);
	}

	return pageTwoUsed;

}


/**
 * Generate filled PDF from character data
 * Returns a data URL that can be used in iframe/embed or downloaded
 */
export async function generateCharacterSheet(data: CharacterSheetData): Promise<string> {
	try {

		// Load templates
		const frontPageDoc = await loadTemplate('Front Page');
		const frontPageShieldDoc = await loadTemplate('Front Page With Shield');
		const featuresPageDoc = await loadTemplate('Features Page');
		const equipmentPageDoc = await loadTemplate('Equipment Languages Notes');

		const beastsPageDoc = await loadTemplate('Beasts Page');
		const familiarsPageDoc = await loadTemplate('Familiars Page');

		const spellsBasicPageDoc = await loadTemplate('Spells Basic');
		const spellsPageTwoDoc = await loadTemplate('Spells Basic');
		const spellsFullCasterPageDoc = await loadTemplate('Spells Full Caster');
		const spellsHalfCasterPageDoc = await loadTemplate('Spells Half Caster');
		const spellsThirdCasterPageDoc = await loadTemplate('Spells Third Caster');
		const spellsSorcererPageDoc = await loadTemplate('Spells Sorcerer');
		const spellsWarlockPageDoc = await loadTemplate('Spells Warlock');
		const spellsMonkPageDoc = await loadTemplate('Spells Monk');

		const wildMagicDoc = await loadTemplate('Wild Magic');
		const exhaustionDoc = await loadTemplate('Exhaustion');

		// Custom Fonts
		const fontOneBuffer = await loadFontBuffer(0);
		//const fontTwoBuffer = await loadFontBuffer(1);

		const templates = [
			frontPageDoc,
			frontPageShieldDoc,
			featuresPageDoc,
			equipmentPageDoc,
			beastsPageDoc,
			familiarsPageDoc,
			spellsBasicPageDoc,
			spellsPageTwoDoc,
			spellsFullCasterPageDoc,
			spellsHalfCasterPageDoc,
			spellsThirdCasterPageDoc,
			spellsSorcererPageDoc,
			spellsWarlockPageDoc,
			spellsMonkPageDoc,
			wildMagicDoc,
			exhaustionDoc,
		]

		// Register and store fonts for each page
		let templateFonts = new Map
		for (let i = 0; i < templates.length; i++) {
			if (!templates[i]) {
				throw new Error('Missing PDF Template: ' + i);
			}
			
			templates[i].registerFontkit(fontkit);
			// We may need this information later, but currently the returned fonts are unused
			let pageFonts: PDFFont[] = [
				await templates[i].embedFont(StandardFonts.Helvetica),
				await templates[i].embedFont(StandardFonts.HelveticaBold),
				await templates[i].embedFont(StandardFonts.HelveticaOblique),
				await templates[i].embedFont(fontOneBuffer),
				// Consider adding other custom font (#2 and onwards)
			]
			// Save the fonts to a Map, where the key is the pageDoc (PDFDocument)
			templateFonts.set(templates[i], pageFonts)
		}
		
		// Grab a reference to each first page (each array only has one page anyways)
		// TODO: Consider removing. Currently unused
		const frontPage = frontPageDoc.getPages()[0];
		const frontPageShield = frontPageShieldDoc.getPages()[0];
		const featuresPage = featuresPageDoc.getPages()[0];
		const equipmentPage = equipmentPageDoc.getPages()[0];

		const beastsPage = beastsPageDoc.getPages()[0];
		const familiarsPage = familiarsPageDoc.getPages()[0];
		
		const spellsBasicPage = spellsBasicPageDoc.getPages()[0];
		const spellsFullCasterPage = spellsFullCasterPageDoc.getPages()[0];
		const spellsHalfCasterPage = spellsHalfCasterPageDoc.getPages()[0];
		const spellsThirdCasterPage = spellsThirdCasterPageDoc.getPages()[0];
		const spellsSorcererPage = spellsSorcererPageDoc.getPages()[0];
		const spellsWarlockPage = spellsWarlockPageDoc.getPages()[0];
		const spellsMonkPage = spellsMonkPageDoc.getPages()[0];

		const wildMagicPage = wildMagicDoc.getPages()[0];
		const exhaustionPage = exhaustionDoc.getPages()[0];

		// Start filling pages with data
		let freshPdfDoc = await PDFDocument.create()

		// Check if we need to use the default Front Page or the version with a shield
		if (data.characterReference.inventory.some(item => item.toLowerCase().includes('shield'))) {
			// Shield found! Use the shield variant of page one
			await fillFrontPage(frontPageShieldDoc, data, templateFonts.get(frontPageShieldDoc)[3], templateFonts.get(frontPageShieldDoc)[1], templateFonts.get(frontPageShieldDoc)[2], true);
			const [frontPageShieldCopy] = await freshPdfDoc.copyPages(frontPageShieldDoc, [0])
			freshPdfDoc.addPage(frontPageShieldCopy)

		} else {
			// All other characters use the basic page one, with a simple AC layout
			await fillFrontPage(frontPageDoc, data, templateFonts.get(frontPageDoc)[3], templateFonts.get(frontPageDoc)[1], templateFonts.get(frontPageDoc)[2], false);
			const [frontPageCopy] = await freshPdfDoc.copyPages(frontPageDoc, [0])
			freshPdfDoc.addPage(frontPageCopy)
		}

		await fillFeaturesPage(featuresPageDoc, data, templateFonts.get(featuresPageDoc)[3], templateFonts.get(featuresPageDoc)[1], templateFonts.get(featuresPageDoc)[2]);
		await fillEquipmentPage(equipmentPageDoc, data, templateFonts.get(equipmentPageDoc)[3], templateFonts.get(equipmentPageDoc)[1], templateFonts.get(equipmentPageDoc)[2]);
		
		const [featuresPageCopy] = await freshPdfDoc.copyPages(featuresPageDoc, [0])
		const [equipmentPageCopy] = await freshPdfDoc.copyPages(equipmentPageDoc, [0])

		freshPdfDoc.addPage(featuresPageCopy)
		freshPdfDoc.addPage(equipmentPageCopy)

		// For other export pages, we may need to check the character's details to see what pages will be added
		const char = data.characterReference;
		let selectedClass = char.class;
		let selectedSubClass = char.subclass;
		let selectedSpecies = char.race;
		let selectedSubSpecies = char.subrace;

		// Check beast usage
		if (hasBeastAccess(char)) {
			const beastType = getBeastTabName(char);
			if (beastType == 'Familiars') {
				await fillBeastsPage(familiarsPageDoc, data, templateFonts.get(familiarsPageDoc)[3], templateFonts.get(familiarsPageDoc)[1], templateFonts.get(familiarsPageDoc)[2]);
				const [familiarsPageCopy] = await freshPdfDoc.copyPages(familiarsPageDoc, [0])
				freshPdfDoc.addPage(familiarsPageCopy)
			} else {
				await fillBeastsPage(beastsPageDoc, data, templateFonts.get(beastsPageDoc)[3], templateFonts.get(beastsPageDoc)[1], templateFonts.get(beastsPageDoc)[2]);
				const [beastsPageCopy] = await freshPdfDoc.copyPages(beastsPageDoc, [0])
				freshPdfDoc.addPage(beastsPageCopy)
			}
			
		}
		
		// Check spell usage, and ID which spell page one to use for this character
		let spellsPageOneDoc: PDFDocument | undefined = undefined;
		switch (selectedClass) {
			case 'Bard':
			case 'Cleric':
			case 'Druid':
			case 'Wizard':
				spellsPageOneDoc = spellsFullCasterPageDoc;
				break;

			case 'Paladin':
			case 'Ranger':
				spellsPageOneDoc = spellsHalfCasterPageDoc;
				break;

			case 'Fighter':
			case 'Rogue':
				// Go deeper and see if the right subclass is there
				if (selectedSubClass == 'Eldritch Knight' || selectedSubClass == 'Arcane Trickster') {
					spellsPageOneDoc = spellsThirdCasterPageDoc;
				}
				break;

			case 'Warlock':
				spellsPageOneDoc = spellsWarlockPageDoc;
				break;

			case 'Sorcerer':
				spellsPageOneDoc = spellsSorcererPageDoc;
				break;

			case 'Monk':
				// Way of the Open Hand is the only Monk subclass that doesn't get spells
				if (selectedSubClass == 'Way of the Open Hand') {
					break;
				}
				spellsPageOneDoc = spellsMonkPageDoc;
				break;

			default: 
				break;
		}

		if (!spellsPageOneDoc) {
			const magicInitiateRegex = /Magic Initiate (.+) \(/;
			let magicInitiateClass: string | undefined = undefined
			let isSpellSniper = false

			// Check each feature for relevant Feats
			data.features.map((feature: string) => {
				// Check for Magic Initiate
				const regexResults = feature.match(magicInitiateRegex);
				if (regexResults?.length && (regexResults?.length >= 2)) {
					magicInitiateClass = regexResults[1];
				}

				// Check for Spell Sniper
				if (feature == 'Spell Sniper') {
					isSpellSniper = true;
				}
			});

			if ((selectedSubClass == 'Totem Warrior') || 
				['High Elf', 'Dark Elf', 'Forest Gnome', 'Tiefling'].includes(selectedSpecies) ||
				(selectedSubSpecies && ['High Elf', 'Dark Elf', 'Forest Gnome', 'Tiefling'].includes(selectedSubSpecies)) ||
				(magicInitiateClass) || (isSpellSniper)
			) {
				spellsPageOneDoc = spellsBasicPageDoc;
			}
		}

		// If spells are indeed used, also attach the spell page(s)
		if (spellsPageOneDoc) {

			// fill out the spell page(s)
			// fillSpellsPage() returns a boolean, telling us if two pages were used
			let needsTwoSpellPages = await fillSpellsPage(data, [
				{
					page: spellsPageOneDoc,
					font: templateFonts.get(spellsPageOneDoc)[3],
					boldFont: templateFonts.get(spellsPageOneDoc)[1],
					italicFont: templateFonts.get(spellsPageOneDoc)[2]
				},
				{
					page: spellsPageTwoDoc,
					font: templateFonts.get(spellsPageTwoDoc)[3],
					boldFont: templateFonts.get(spellsPageTwoDoc)[1],
					italicFont: templateFonts.get(spellsPageTwoDoc)[2]
				},
			]);

			// Add page 1
			const [spellsPageOneCopy] = await freshPdfDoc.copyPages(spellsPageOneDoc, [0])
			freshPdfDoc.addPage(spellsPageOneCopy)

			// Add page 2, if two pages were needed
			if (needsTwoSpellPages) {
				const [spellsPageTwoCopy] = await freshPdfDoc.copyPages(spellsPageTwoDoc, [0])
				freshPdfDoc.addPage(spellsPageTwoCopy)
			}
			
		}

		if (data.subclass == 'Berserker') {
			const [exhaustionPageCopy] = await freshPdfDoc.copyPages(exhaustionDoc, [0])
			freshPdfDoc.addPage(exhaustionPageCopy)
		}

		if (data.subclass == 'Wild Magic') {
			const [wildMagicPageCopy] = await freshPdfDoc.copyPages(wildMagicDoc, [0])
			freshPdfDoc.addPage(wildMagicPageCopy)
		}
		
		const pdfBytes = await freshPdfDoc.save();

		const byteArray = new Uint8Array(pdfBytes);
		const blob = new Blob([byteArray], { type: 'application/pdf' });
		return URL.createObjectURL(blob);

	} catch (error) {
		console.error('Error generating PDF:', error);
		throw new Error(`Failed to generate character sheet: ${error instanceof Error ? error.message : 'Unknown error'}`);
	}
}

/**
 * Download the generated PDF
 */
export async function downloadCharacterSheet(data: CharacterSheetData, filename?: string): Promise<void> {
	const pdfUrl = await generateCharacterSheet(data);
	const link = document.createElement('a');
	link.href = pdfUrl;
	link.download = filename || `${data.characterName || 'character'}-sheet.pdf`;
	link.click();
	URL.revokeObjectURL(pdfUrl);
}
