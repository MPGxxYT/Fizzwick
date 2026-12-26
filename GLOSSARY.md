# Fizzwick

A mocktail recipe app where each drink has parts you can swap, and the ingredients and steps follow your choices. The app uses bartending vocabulary throughout.

## Drinks

**Drink**:
A base mocktail recipe with a glass, a Method, fixed parts, and one or more Slots.
_Avoid_: Recipe, base, template, mocktail (inside the app)

**House Drink**:
A Drink that ships with Fizzwick and changes only when the app updates.
_Avoid_: Built-in drink, default drink

**Custom Drink**:
A Drink a user made or imported, which they can edit and delete. An import always becomes a new Custom Drink, never replacing an existing one.
Its ID starts with `my-`, which no House Drink ID does, and never changes. The Drink list marks Custom Drinks "Yours".
_Avoid_: User drink, imported drink

**Backup**:
One file holding every Custom Drink, with its photo, every Favorite and My Bar's ticks, made and restored in Settings. Restoring replaces a Drink or Favorite with the same ID, and My Bar if the file has one.
_Avoid_: Export, sync, import

**Slot**:
A place in a Drink where one Option is swapped in, such as fruit, sweetener, fizz, or garnish. A Slot may be optional, in which case leaving it empty drops its ingredients and steps.
_Avoid_: Swap, variable, category, component

**Option**:
One choice that can fill a Slot, bringing its own ingredients, amounts, and step wording, and possibly a different Method.
_Avoid_: Variant, choice, ingredient

**Retired Option**:
An Option that can no longer be picked but still appears in Favorites that already use it. Options are retired, never removed.
_Avoid_: Deleted option, deprecated option

**Riff**:
A Drink together with the Option picked for each of its Slots.
_Avoid_: Mix, combo, build, variation

**House Spec**:
The Riff a Drink opens with: its standard version. A House Drink's is Fizzwick's; a Custom Drink's is whatever its maker set, and for a copy it starts as the Riff that was copied.
_Avoid_: Default riff, original, classic

**Riff link**:
A link that opens a Riff: the Drink's ID and the Option picked for each Slot that differs from the House Spec, IDs only. A Riff link with no picks opens the House Spec.
_Avoid_: Share link, deep link, URL

**Favorite**:
A Riff the user has saved, with an optional name and note.
_Avoid_: Bookmark, saved drink

**Flavor Tag**:
A label describing how a Drink tastes, such as citrus, herbal, creamy, or spicy.
_Avoid_: Category, genre

**Shelf**:
A group on the Drink list, by how a House Drink tastes or is served, such as Fizzy & fruity or Warm & savory. Each House Drink sits on one. Custom Drinks sit on Yours, at the top.
_Avoid_: Category, section, collection

**Filter**:
A choice on the Drink list that keeps only some Drinks: a mark (Yours, New or Holiday), a Method, a Flavor Tag, tools, ingredients or Can make. Drinks have to fit every Filter that's on. The search is separate, and stays when the Filters are cleared.
_Avoid_: Facet, refinement, tag filter

**New**:
The mark on the House Drinks added in the latest batch, going by each Drink's added date. It lasts 30 days, or until the next batch takes it over.
_Avoid_: Recent, fresh, latest

**Holiday**:
The mark on the House Drinks made for Christmas and the winter holidays, shown in red and white candy cane stripes. It stays all year; the Drinks keep their usual Shelves.
_Avoid_: Seasonal, Christmas tag, festive

**Dietary Tag**:
A label on an Option marking caffeine, dairy, nuts, or egg. A Riff shows the Dietary Tags of its current Options.
_Avoid_: Allergen flag, warning

## Making

**Method**:
How a Drink is put together: build, shake, stir, blend, or a variant such as dry shake.
_Avoid_: Technique, style

**Mise en Place**:
Everything a Riff needs, laid out before the first step: the glass, the tools, and the ingredients with amounts.
_Avoid_: Prep list, shopping list, checklist

**Top**:
A measure meaning "fill the rest of the glass", with no fixed amount.
_Avoid_: Fill, splash

**Experimental changes**:
A setting that swaps in House Drink changes still being taste tested, such as Softer citrus. A change that passes a taste test moves into the Drink's recipe and out of the setting. A Riff keeps its picks; only the amounts change.
_Avoid_: Beta mode, test mode

**Softer citrus**:
The Experimental change that lowers citrus in the House Drinks that run sour and evens out their sweetener swaps.
_Avoid_: Low acid mode, mocktail mode

**Bar Term**:
A bartending word with a short plain definition that the app can explain wherever it appears.
_Avoid_: Tooltip, jargon, vocab word

**Prep**:
The short steps on a Bar Term for making, cutting, or doing the thing it names, such as making a syrup or cutting a lime wheel. A Drink's steps use the result and don't repeat the Prep.
_Avoid_: Sub-recipe, instructions, how-to

**Bar Item**:
Something you'd buy or make once, such as Lemons or raspberry syrup, standing for the recipe wordings that use it: fresh lemon juice, lemon wheel, lemon peel.
_Avoid_: Stock item, pantry item, ingredient type

**My Bar**:
The tools and Bar Items you've ticked as having, saved on this device.
_Avoid_: My Stock, pantry, inventory

**Counts as**:
What an ingredient in a Custom Drink means on My Bar: a Bar Item, an item of its own, or always on hand. It's suggested from the name unless you choose.
_Avoid_: Mapping, ingredient type

**Can make**:
A toggle on the Drink list that keeps only Drinks with a Riff you have everything for in My Bar, opened on the one closest to the House Spec. Water, garnishes and tools a kitchen has a stand-in for never stop you.
_Avoid_: In stock, available, have filter
