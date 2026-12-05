# Construction production chains

Buildings (rectangles) and resources (rounded rectangles) making Construction, traced back through every material input to what is taken out of the ground or the sea (circles).
Buildings and resources not in the game yet are dashed.

Left out to keep the chains readable: the inputs nearly every building takes in, EnergyElectric, Water and every kind of Work.

Construction is made of three kinds of material:
- Structurals: simple materials with simple physical properties, like supporting weight
    - made of Metals & Minerals
    - stand for metals, regolith, clay, alloys & the like
- Composites: complex materials with complex physical & chemical properties, like thermal insulation or elasticity
    - made of Minerals & Chemicals, by BioReactor, which also takes in WasteBio
        - so BioReactor stays one of the few early takers of WasteBio
- Robotics: every machine is an automated robot, with its electronics built in
    - made of Composites, Chemicals & very few Structurals (1)

Refining is one building, the Refinery, with a pooled function for each ore: OreMetal into Metals, OreMineral into Minerals, OreUranium into Uranium.
It replaces Metal Smelter, Mineral Refinery & Uranium Mill. Uranium is not part of the Construction chains, so it is not drawn.
- Refinery is drawn with Metal Smelter's SGLs
- Refinery is level 1, the same as Extractor, which mines the ores it refines
- Metal Smelter, Mineral Refinery & Uranium Mill are retired, as MineralFurnace was:
    - removed from buildings.md
    - Mineral Refinery's & Uranium Mill's SGLs kept in building-sketches.md

The Construction Yard has three pooled functions, one for each material: Structurals, Composites or Robotics into Construction.

```mermaid
graph LR
    classDef planned stroke-dasharray: 5 5
    classDef source fill:#d2b48c,color:#000

    G_metals(("ground: metals")):::source
    G_minerals(("ground: minerals")):::source
    G_elevation(("elevation")):::source
    G_seawater(("seawater")):::source
    G_soil(("soil")):::source

    B_Extractor["Extractor"]
    B_Quarry["Quarry"]:::planned
    B_Refinery["Refinery"]:::planned
    B_ChemWorks["ChemWorks"]
    B_BrineWorks["BrineWorks"]
    B_Agriplot["Agriplot"]
    B_Aquaplot["Aquaplot"]
    B_FoodProcessor["FoodProcessor"]
    B_Composter["Composter"]
    B_Fertilizatron["Fertilizatron"]
    B_StructuralsMaker["Structurals maker"]:::planned
    B_BioReactor["BioReactor"]
    B_RoboticsMaker["Robotics maker"]:::planned
    B_ConstructionYard["Construction Yard"]:::planned

    R_OreMetal("OreMetal")
    R_OreMineral("OreMineral")
    R_Metals("Metals")
    R_Minerals("Minerals")
    R_Chemicals("Chemicals")
    R_FoodRaw("FoodRaw")
    R_Fertilizer("Fertilizer")
    R_WasteBio("WasteBio")
    R_Structurals("Structurals"):::planned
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
    G_seawater --> B_BrineWorks
    B_BrineWorks --> R_Chemicals
    B_BrineWorks --> R_Minerals

    R_Metals --> B_StructuralsMaker
    R_Minerals --> B_StructuralsMaker
    B_StructuralsMaker --> R_Structurals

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

    R_WasteBio --> B_BioReactor
    R_Minerals --> B_BioReactor
    R_Chemicals --> B_BioReactor
    B_BioReactor --> R_Composites

    R_Composites --> B_RoboticsMaker
    R_Chemicals --> B_RoboticsMaker
    R_Structurals --> B_RoboticsMaker
    B_RoboticsMaker --> R_Robotics

    R_Structurals --> B_ConstructionYard
    R_Composites --> B_ConstructionYard
    R_Robotics --> B_ConstructionYard
    B_ConstructionYard --> R_Construction
```

Open points:
- which buildings make Structurals & Robotics: existing ones (e.g. Metalurgy for Structurals) or new ones, & their levels
    - Structurals early: Metals from level 2, Minerals from level 1
    - Composites once Chemicals come, Robotics last
- BioReactor makes Composites instead of Polymers
- materials no longer needed: Glass, Ceramics, StructuralAlloys, Polymers, Regolith, Electronics, Machinery
    - to be removed from resources.md
    - Silica, Clay & MineralFurnace already removed; MineralFurnace's graphics kept in building-sketches.md
- Refinery: pool size
    - its pooled functions cannot have levels of their own, so all three ores can be refined from level 1 on
