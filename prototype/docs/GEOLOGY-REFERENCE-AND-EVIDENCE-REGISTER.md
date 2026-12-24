# 1f.3 — Geology: sources, assumptions, limits

**Кратко (RU):** здесь записано, на какие источники опирается каждое утверждение о породах, складках, каротаже и долотах, и что придумано.
Сами страницы из этой рабочей среды открыть нельзя: сеть закрыта. Прочитаны только выдержки из поиска. Поэтому всё остаётся в классе C
(учебная иллюстрация), пока специалист не сверит источники.

## How the sources were read
On 24 Dec 2026 by web search. The network rules of the work environment block the pages themselves, so **only the extracts shown by the search
were read, not the full documents**. A claim is marked "extract" when such a text supports it and "general" when it is common textbook knowledge
for which no extract was found. **No entry raises anything above Class C.** To reach Class B, a person has to open the source and confirm the passage.

Classes: **A** validated against measured data · **B** taken from a cited, opened source · **C** illustrative.

## Claims
| # | Claim used in the application | Support | Source |
|---|---|---|---|
| G1 | Anticline: oldest beds in the core; syncline: the opposite | extract | USGS, Geology of Arches National Park [1]; Lumen Learning, Reading folds [2] |
| G2 | Normal fault: the hanging wall moves down, extension | extract | LibreTexts, An Introduction to Geology, 9.5 Faults [3] |
| G3 | Unconformity: a gap in time between older and younger rock; angular: tilted beds below | extract | USGS Thesaurus [4]; Tufts University handout [5] |
| G4 | A trap needs source rock, reservoir, seal and a closed shape; gas above oil above water | extract, except the order of the fluids (general, density) | KGS, Oil and gas primer [6]; Penn State PNG 301 [7]; USGS Bulletin 1870 [8] |
| G5 | Conglomerate: rounded pieces above 2 mm in a matrix | extract | USGS, What are sedimentary rocks? [9] |
| G6 | Limestone is calcium carbonate, dolomite calcium-magnesium carbonate; shale splits along bedding; evaporites form when water evaporates | extract | KGS, Sedimentary rocks [10]; USGS [9] |
| G7 | Gamma ray is high in shale, low in sandstone and limestone | extract | KGS, Reading the rocks from wireline logs [11] |
| G8 | Density and neutron logs help to tell quartz, calcite, dolomite and some evaporites apart | extract | KGS [11] |
| G9 | Sonic time rises with porosity | extract | KGS, Dakota Aquifer Program [12] |
| G10 | Resistivity depends on the water in the pores; oil or gas instead of salt water raises it | first half extract, second half general | USGS Water-Supply Paper 2321 [13] |
| G11 | PDC bits shear, roller-cone teeth gouge and crush | extract | SLB, Defining bits [14] |
| G12 | Cuttings arrive after a lag and are mixed | extract | SLB, Defining mud logging [15]; PetroWiki, Cuttings analysis during mud logging [16] |
| G13 | Porosity is the share of pore space, permeability the ease of flow; clay-rich rock has pores but hardly lets fluid pass | extract for the terms, general for the comparison | USGS Bulletin 1870 [8] |
| G14 | Appearance of rocks: cross-bedding in dune sandstone, mud cracks, stylolites, dark finely layered shale | general | – |

## Record for each model
| Model | Explanation | Assumptions | Limits | Class |
|---|---|---|---|---|
| Beds and thicknesses | order of deposition in a possible sequence | invented numbers | no real place, no age in years | C |
| Folds | smooth arch and trough | constant vertical thickness | no thinning of the limbs, no small folds | C |
| Fault | rigid slip along a plane | dip 60°, one slip value | no drag, no growth, no sealing behaviour | C |
| Trap | level contacts in a closed arch | contacts chosen so that the arch holds them | no migration, no volumes, no pressure | C |
| Pore space and flow | words and bars "low" to "high" | ranking of rock types | **no percent, no millidarcy** | C |
| Logs | four curves from low to high with smooth transitions and small ripple | ranking of rock types | **no API units, ohm·m, g/cm³ or µs/ft; never field data** | C |
| Progress of the bit | bar for comparison | ranking of rocks for two bits | **no rate of penetration** | C |
| Lag | time grows with depth | one factor for the screen | no annular volume, no pump rate | C |
| Marks and shape of cuttings | rings, dents, flakes, grains | drawn | the real shape depends on much more; not confirmed by a source | C |

## Never stated
Rock strength, pressure, temperature, reservoir size, reserves, drilling rate, mud weight, casing depths or anything about a real location.
Tests keep units of rock physics out of the texts (`test/geology.test.js`).

## Open points for a specialist
1. Open the sources above and confirm the passages; correct texts where a source says otherwise.
2. Check the ranking of the relative numbers in `src/geo/model.js` (`log`, `flow`, `pace`).
3. Check the Russian terms in `GLOSSARY.md` (formation … resistivity).

## Sources
All addresses found on 24 Dec 2026.
1. https://www.usgs.gov/geology-and-ecology-of-national-parks/geology-arches-national-park
2. https://courses.lumenlearning.com/geo/chapter/reading-folds/
3. https://geo.libretexts.org/Bookshelves/Geology/Book:_An_Introduction_to_Geology_(Johnson_Affolter_Inkenbrandt_and_Mosher)/09:_Crustal_Deformation_and_Earthquakes/9.05:_Faults
4. https://apps.usgs.gov/thesaurus/term-simple.php?thcode=2&code=1198
5. https://bpb-us-e1.wpmucdn.com/sites.tufts.edu/dist/9/5044/files/2024/02/WhatisUnconformity.pdf
6. https://www.kgs.ku.edu/Publications/Oil/primer05.html
7. https://www.e-education.psu.edu/png301/node/8
8. https://pubs.usgs.gov/bul/1870/report.pdf
9. https://www.usgs.gov/faqs/what-are-sedimentary-rocks
10. https://www.kgs.ku.edu/General/Class/sedimentary.html
11. https://www.kgs.ku.edu/PRS/ReadRocks/Overlay.html
12. https://www.kgs.ku.edu/Dakota/vol3/fy91/rep04.htm
13. https://pubs.usgs.gov/wsp/2321/report.pdf
14. https://www.slb.com/resource-library/oilfield-review/defining-series/defining-bits
15. https://slb.com/resource-library/oilfield-review/defining-series/defining-mud-logging
16. https://petrowiki.spe.org/Cuttings_analysis_during_mud_logging
