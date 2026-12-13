# Construction production chains

Buildings (rectangles) and resources (rounded rectangles) making Construction, traced back through every material input to what is taken out of the ground or the sea (circles).
Levels are given in brackets, as buildings.md has them.
Buildings not in the game yet are dashed: the quarry is only planned, and BrineWorks has no SGLs.

Left out to keep the chains readable: the inputs nearly every building takes in, EnergyElectric, Water and every kind of Work.

Construction is made of three kinds of material:
- Structurals: simple materials with simple physical properties, like supporting weight
    - stand for metals, regolith, clay, alloys & the like
    - made of Metals, Minerals & Chemicals, by Metallurgy
- Composites: complex materials with complex physical & chemical properties, like thermal insulation or elasticity
    - made of WasteBio & Chemicals, by BioReactor
        - so BioReactor is one of the few takers of WasteBio
- Robotics: every machine is an automated robot, with its electronics built in
    - made of Composites, Chemicals & a few Structurals, by RoboFab

Refining is one building, the Refinery, with a pooled function for each ore: OreMetal into Metals, OreMineral into Minerals, OreUranium into Uranium.
Uranium is not part of the Construction chains, so it is not drawn.

The Constructor has one function, taking in Structurals, Composites, Robotics & Chemicals together, besides energy & work.

```mermaid
graph LR
    classDef planned stroke-dasharray: 5 5
    classDef source fill:#d2b48c,color:#000

    G_metals(("ground: metals")):::source
    G_minerals(("ground: minerals")):::source
    G_elevation(("elevation")):::source
    G_seawater(("seawater")):::source
    G_soil(("soil")):::source

    B_Extractor["Extractor (1)"]
    B_Quarry["Quarry"]:::planned
    B_Refinery["Refinery (2)"]
    B_ChemWorks["ChemWorks (2)"]
    B_BrineWorks["BrineWorks (4)"]:::planned
    B_Agriplot["Agriplot (1)"]
    B_Aquaplot["Aquaplot (2)"]
    B_FoodProcessor["FoodProcessor (2)"]
    B_Composter["Composter (1)"]
    B_Fertilizatron["Fertilizatron (6)"]
    B_Metallurgy["Metallurgy (3)"]
    B_BioReactor["BioReactor (4)"]
    B_RoboFab["RoboFab (5)"]
    B_Constructor["Constructor (5)"]

    R_OreMetal("OreMetal")
    R_OreMineral("OreMineral")
    R_Metals("Metals")
    R_Minerals("Minerals")
    R_Chemicals("Chemicals")
    R_FoodRaw("FoodRaw")
    R_Fertilizer("Fertilizer")
    R_WasteBio("WasteBio")
    R_Structurals("Structurals")
    R_Composites("Composites")
    R_Robotics("Robotics")
    R_Construction("Construction")

    G_metals --> B_Extractor
    G_minerals --> B_Extractor
    B_Extractor --> R_OreMetal
    B_Extractor --> R_OreMineral
    G_elevation --> B_Quarry
    B_Quarry --> R_OreMineral

    R_OreMetal --> B_Refinery
    B_Refinery --> R_Metals
    R_OreMineral --> B_Refinery
    B_Refinery --> R_Minerals

    R_Minerals --> B_ChemWorks
    B_ChemWorks --> R_Chemicals
    R_Minerals --> B_BrineWorks
    R_Metals --> B_BrineWorks
    B_BrineWorks --> R_Chemicals

    G_soil --> B_Agriplot
    R_Fertilizer --> B_Agriplot
    B_Agriplot --> R_FoodRaw
    B_Agriplot --> R_WasteBio
    G_seawater --> B_Aquaplot
    R_Minerals --> B_Aquaplot
    B_Aquaplot --> R_FoodRaw
    B_Aquaplot --> R_WasteBio
    R_FoodRaw --> B_FoodProcessor
    B_FoodProcessor --> R_WasteBio
    R_WasteBio --> B_Composter
    B_Composter --> R_Fertilizer
    R_Chemicals --> B_Fertilizatron
    B_Fertilizatron --> R_Fertilizer

    R_Metals --> B_Metallurgy
    R_Minerals --> B_Metallurgy
    R_Chemicals --> B_Metallurgy
    B_Metallurgy --> R_Structurals

    R_WasteBio --> B_BioReactor
    R_Chemicals --> B_BioReactor
    B_BioReactor --> R_Composites

    R_Composites --> B_RoboFab
    R_Chemicals --> B_RoboFab
    R_Structurals --> B_RoboFab
    B_RoboFab --> R_Robotics

    R_Structurals --> B_Constructor
    R_Composites --> B_Constructor
    R_Robotics --> B_Constructor
    R_Chemicals --> B_Constructor
    B_Constructor --> R_Construction
```

Open points (see production-chain-imbalances.txt):
- the chain takes in more Construction than the Constructor makes: about 30 for 8
- BrineWorks has no SGLs, so it is not in the game
- Composites are bound to WasteBio, which only food production makes
