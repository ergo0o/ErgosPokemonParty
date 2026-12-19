import test from 'node:test';
import assert from 'node:assert/strict';
import {POKEMON_NAMES,pokemonAccountName,normalizePokemonName,pokemonAccountSprite} from '../site/src/pokemon-account-names.js';
test('every catalog species has German and English aliases with no cross-species collisions',()=>{
 const seen=new Map();
 assert.equal(POKEMON_NAMES.length,1025);
 for(const [id,de,en] of POKEMON_NAMES){
  assert.ok(de&&en);for(const name of [de,en]){
   const key=normalizePokemonName(name);assert.equal(pokemonAccountName(name).id,id);assert.equal(pokemonAccountName(name.toLowerCase()).id,id);
   if(seen.has(key))assert.equal(seen.get(key),id);seen.set(key,id);
  }
 }
 assert.equal(pokemonAccountName(' Glurak ').id,pokemonAccountName('CHARIZARD').id);
 assert.equal(pokemonAccountName("Farfetch'd").name,'Farfetch’d');
 assert.equal(pokemonAccountName('NotAPokemon'),null);assert.equal(pokemonAccountName('Ergo'),null);
});

test('German and English accounts share an avatar by species, including the Ho-Oh administrator',()=>{assert.equal(pokemonAccountSprite('Glurak'),pokemonAccountSprite('Charizard'));assert.equal(pokemonAccountName('Ho-Oh').id,250);assert.equal(pokemonAccountSprite('Ho-Oh'),'https://s3.pokeos.com/pokeos-uploads/assets/pokemon/home/250.png?v=3');assert.equal(pokemonAccountSprite('Ergo'),null);});
