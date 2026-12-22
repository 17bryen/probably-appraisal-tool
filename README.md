# Probably Appraisal Tool

Appraisal sheets for Cybernetic Hands, Ribwich Sandwiches and Plasma Fuel — a fan-made companion tool for **[Probably Stolen: Cyberpunk Shopkeeper Sim](https://store.steampowered.com/app/4348910/Probably_Stolen__Cyberpunk_Shopkeeper_Sim/)** on Steam.

Instead of doing the Station Trade Commission math by hand every time you inspect an item, click through what's printed on it and get an instant, itemized appraisal.

## How to use

1. Open `index.html` in any browser — no install, no build step, no server required.
2. Pick a sheet at the top: **Cybernetic Hand**, **Ribwich Sandwich**, **Plasma Fuel** or **Inspectables**, and set your appraiser rank (top right).
3. Click through each condition exactly as shown on the item in-game:
   - **Ribwich Sandwich**: packaging, production date (year + month), packing facility number, deluxe parts (sesame bun / extra pickles), patty count, Davre logo, Ribwich sticker.
   - **Cybernetic Hand**: material, condition, control interface, add-ons (armored / blade).
   - **Plasma Fuel**: seal, plasma color, casing wear, cracks, uncovered screws, reinforced casing.
   - **Inspectables** (reference only): how to spot flawed Immunivax injectors, Hemingway cigarettes and Food Stamps, with the guide pictures. Each item's flaws are listed from the biggest price drop down.
4. The receipt on the right updates live as you click — total value, a full itemized breakdown, a GENUINE / COUNTERFEIT stamp for Ribwiches, the range that counts as a Perfect estimate, and the fee your rank earns for it.
5. Hover (or tap) a section name with a dotted underline to see the pictures from the in-game guide for each option.
6. Use **RESET** (bottom of the sheet) to clear the current sheet's inputs back to their defaults. It doesn't reload the page or lose your place.

Production year, month and packing facility are buttons showing the current choice; click one to open a grid of the values Davre actually used, plus **Not shown** for a missing number. A year outside both production runs is counterfeit the same way, so pick Not shown for it too. On the facility grid, high-quality facilities are green and low-quality ones red.

## Pricing rules

Hands and Ribwiches follow the in-game Station Trade Commission appraisal guides.

Plasma Fuel uses the values the game grades your estimate against: base 300 cr, minimum 90 cr, wear −45, heavy wear −90, cracks −150, uncovered screws −30, reinforced +60, high quality color +150, poor color −150. The in-game Plasma Cartridge guide prints each of these at one third (base 100, minimum 30, …), so its numbers come out three times too low. Manufacturer bonuses:

| Seal | Bonus | Only when |
|---|---|---|
| Lower Levels | +60 | color is standard or poor |
| ZhongHua Shipbuilding | +120 | no wear, cracks or uncovered screws (reinforced is fine), standard color |
| Republic Naval Requisition | +120 | no cracks, standard color |
| Ignition Lab | +750 | no wear, cracks, uncovered screws or reinforcement, high quality color |

Inspectables: a flawed item's value is set to a fixed price. Immunivax (genuine 160 cr): unusable 8 cr, counterfeit 40 cr, expired 80 cr. Hemingway Cigarettes (genuine 100 cr): counterfeit 50 cr. Food Stamps (genuine 75% of the printed value): counterfeit 8 cr.

The Commission fee is your rank's base fee plus a percentage of your estimate; a Perfect estimate is within 5% of the true value.

| Rank | Base fee | Perfect | Excellent | Good | Mediocre | Awful |
|---|---|---|---|---|---|---|
| Junior | 20 | 15% | 12% | 10% | 8% | 5% |
| Appraiser | 40 | 18% | 15% | 12% | 10% | refused |
| Senior | 60 | 21% | 18% | 15% | refused | refused |
| Master | 100 | 25% | 21% | refused | refused | refused |

## Credits

Reference pictures (in `ref/`) come from Probably Stolen's own appraisal guides and item art, © Questing Goose Studio, and are used here only as a reference for players.

Built on [Probably Stolen Sheeter](https://github.com/halconrandom/probablysheeter) by halcon.dev, which made the original Ribwich and Cybernetic Hand sheets.

Thanks to **Questing Goose Studio** for making Probably Stolen. This is an unofficial fan project, not affiliated with or endorsed by the developer.

## Bugs / feature requests

Open an issue: https://github.com/17bryen/probably-appraisal-tool/issues
