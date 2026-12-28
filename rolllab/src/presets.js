/* Embedded to support file:// with no requests for JSON. See examples/ for portable copies. */
(function (root) {
  'use strict';

  const starter = {
    version: 1,
    name: 'Starter Egg',
    icon: 'egg',
    drops: [
      { name: 'Dog', icon: 'dog', rarity: 'Common', weight: 450 },
      { name: 'Bunny', icon: 'bunny', rarity: 'Uncommon', weight: 270 },
      { name: 'Fox', icon: 'fox', rarity: 'Rare', weight: 150 },
      { name: 'Ice Wolf', icon: 'wolf', rarity: 'Epic', weight: 80 },
      { name: 'Sun Dragon', icon: 'dragon', rarity: 'Legendary', weight: 40 },
      { name: 'Void Cat', icon: 'cat', rarity: 'Mythic', weight: 10 },
    ],
    simulation: { rolls: 10000, luck: 1, seed: null },
    economy: { baseCost: 100, costGrowth: 1.2, baseIncome: 5, incomeGrowth: 1.15, levels: 25 },
    rebirth: { count: 3, bonusPercent: 50, mode: 'additive', firstCost: 100000, costGrowth: 2 },
  };
  const vault = {
    version: 1,
    name: 'Treasure Chest',
    icon: 'chest',
    drops: [
      { name: 'Coins', icon: 'coin', rarity: 'Common', weight: 6000 },
      { name: 'Luck Potion', icon: 'potion', rarity: 'Uncommon', weight: 2400 },
      { name: 'Sapphire', icon: 'gem', rarity: 'Rare', weight: 1100 },
      { name: 'Crystal Blade', icon: 'sword', rarity: 'Epic', weight: 450 },
      { name: 'Royal Crown', icon: 'crown', rarity: 'Legendary', weight: 48 },
      { name: 'Astral Shard', icon: 'crystal', rarity: 'Mythic', weight: 2 },
    ],
    simulation: { rolls: 50000, luck: 2, seed: 12345 },
    economy: { baseCost: 35, costGrowth: 1.25, baseIncome: 3, incomeGrowth: 1.18, levels: 40 },
    rebirth: { count: 5, bonusPercent: 75, mode: 'compound', firstCost: 250000, costGrowth: 2.3 },
  };
  const grove = {
    version: 1,
    name: 'Enchanted Grove',
    icon: 'frog',
    drops: [
      { name: 'Pond Frog', icon: 'frog', rarity: 'Common', weight: 75 },
      { name: 'Honey Bee', icon: 'bee', rarity: 'Uncommon', weight: 18 },
      { name: 'Moon Crystal', icon: 'crystal', rarity: 'Rare', weight: 5.5 },
      { name: 'Wishing Star', icon: 'star', rarity: 'Legendary', weight: 1.5 },
    ],
    simulation: { rolls: 25000, luck: 1.5, seed: 42 },
    economy: { baseCost: 10, costGrowth: 1.14, baseIncome: 2, incomeGrowth: 1.12, levels: 15 },
    rebirth: { count: 8, bonusPercent: 25, mode: 'additive', firstCost: 3000, costGrowth: 1.35 },
  };

  const presets = [starter, vault, grove];
  if (typeof module === 'object' && module.exports) module.exports = presets;
  else root.RollPresets = presets;
})(globalThis);
