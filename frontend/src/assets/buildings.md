# Destroy

# WaterWells

## Construction

duration=2000
size=1

## Function

EnergyElectric 3
WorkTechnical 1
->
Water groundwater

## Tags

water

# Habitats

## Construction

duration=4000
size=2

## Function

Name: Basic needs

Water 2
FoodRaw 5
FoodProcessed 3
EnergyElectric 4
EducationGeneral 3
->
Sewage 6

## Function

Name: Physical health

HealthPhysical 3
->
Hapiness 1

## Function

Name: Mental health

HealthMental 3
->
Hapiness 1

## Function

Name: Social health

HealthSocial 3
->
Hapiness 1

## Function

Name: Childcare

Childcare 2
->
Hapiness 1

## Function

Name: Maintainers
Pool: true

EducationTechnical 1
->
WorkMaintenance 6

## Function

Name: Technicians
Pool: true

EducationTechnical 2
EducationMathematical 1
->
WorkTechnical 6

## Function

Name: Administrators
Pool: true

EducationSocial 1
EducationMathematical 1
->
WorkAdministrative 6

## Function

Name: Engineers
Pool: true

EducationTechnical 3
EducationMathematical 2
-> 
WorkEngineering 6

## Function

Name: Educators
Pool: true

EducationMathematical 2
EducationSocial 3
->
WorkEducational 6

## Function

Name: Scientists
Pool: true

EducationMathematical 3
EducationTechnical 3
->
WorkScientific 6

## Tags

people

## Properties

poolSize=6

# Agriplot

## Construction

duration=2200
size=1

## Function

Water 4
Fertilizer 2
EnergyElectric 1
WorkTechnical 2
->
FoodRaw soil
WasteBio soil/3

## Tags

food

# WindLoop

## Construction

size=2

## Function

WorkTechnical 1
->
EnergyElectric wind

## Tags

energy

# Park

## Function

Water 3
WorkMaintenance 2
->
HealthPhysical 1 pollution
HealthMental 1 pollution
HealthSocial 3 pollution

## Tags

people

## Construction

duration=2000
size=0

# SkyTower

## Construction

size=2

## Function

EnergyElectric 4
WorkAdministrative 2
WorkMaintenance 2
->
ImportExport 50

## Properties

randomizedDelayAnimationStart=20

## Tags

transport

# Resonator

## Construction

duration=4060
size=2

## Function

WorkEngineering 1
WorkTechnical 2
->
ElectricResonance 20

## Properties

randomizedDelayAnimationStart=6

## Tags

transport


# Composter

## Construction

duration=2200
size=1

## Function

WasteBio 5
EnergyElectric 1
WorkTechnical 1
->
Fertilizer 5

## Tags

food
industry

# Library

## Construction

size=1

## Function

EnergyElectric 1
WorkEducational 1
WorkAdministrative 1
->
HealthMental 6

## Properties

mandatesNeeded=2
levelNeeded=2

## Tags

people

# SunCatcher

## Construction

size=2

## Function

WorkTechnical 1
->
EnergyElectric insolation

## Properties

mandatesNeeded=2
levelNeeded=2

## Tags

energy

# TownSquare

## Construction

size=1

## Function

WorkMaintenance 2
EnergyElectric 1
Water 2
->
HealthSocial 8 pollution

## Properties

mandatesNeeded=2
levelNeeded=2

## Tags

people

# WaterTreatment

## Construction

size=2

## Function

Sewage 20
EnergyElectric 8
WorkTechnical 2
->
Water 10

## Properties

mandatesNeeded=2
levelNeeded=1

## Tags

water
industry

# FoodProcessor

## Construction

duration=3460
size=2

## Function

EnergyElectric 10
WorkTechnical 1
Water 8
FoodRaw 18
->
FoodProcessed 12
WasteBio 8

## Tags

food

## Properties

mandatesNeeded=2
levelNeeded=2
pollutionArea=1

# Aquaplot

## Construction

duration=3200
size=1

## Function

Minerals 2
EnergyElectric 1
WorkTechnical 2
->
FoodRaw seawater
WasteBio seawater/8

## Tags

food

## Properties

marine=true
mandatesNeeded=4
levelNeeded=2

# Arena

## Construction

size=2

## Function

EnergyElectric 10
WorkAdministrative 2
->
HealthSocial 20

## Properties

mandatesNeeded=4
levelNeeded=3

## Tags

people

# ChildKeep

## Construction

duration=1800
size=1

## Function

Water 5
FoodRaw 3
FoodProcessed 2
EnergyElectric 4
WorkEducational 4
WorkMaintenance 1
->
Childcare 10 pollution
Sewage 6

## Properties

mandatesNeeded=4
levelNeeded=1

## Tags

education

# School

## Construction

size=2

## Function

WorkEducational 3
EnergyElectric 4
Water 4
WorkMaintenance 1
->
EducationGeneral 12
Sewage 2

## Properties

mandatesNeeded=4
levelNeeded=1

## Tags

education

# Extractor

## Construction

duration=1900
size=2

## Function

Name: Metals
Pool: true

EnergyElectric 5
WorkTechnical 5
WorkEngineering 1
->
OreMetal metals

## Function

Name: Minerals
Pool: true

EnergyElectric 3
WorkTechnical 3
WorkEngineering 1
->
OreMineral minerals

## Function

Name: Uranium
Pool: true

EnergyElectric 4
Water 3
WorkTechnical 2
WorkEngineering 1
->
OreUranium uranium

## Properties

mandatesNeeded=7
levelNeeded=1
showFloor=false
pollutionArea=3
poolSize=4

## Tags

mining

# Metal Smelter

## Construction

size=3

## Function

WorkTechnical 3
EnergyElectric 10
Water 5
OreMetal 5
->
Metals 10

## Properties

mandatesNeeded=7
levelNeeded=2
pollutionArea=4

## Tags

mining

# Mineral Refinery

## Construction

size=3

## Function

Name: Basic operations

WorkTechnical 2
EnergyElectric 3
->

## Function

Name: Minerals
Pool: true

EnergyElectric 1
Water 1
OreMineral 1
WorkMaintenance 1
->
Minerals 2

## Function

Name: Silica
Pool: true

EnergyElectric 1
Water 1
OreMineral 1
WorkMaintenance 1
->
Silica 2

## Function

Name: Clay
Pool: true

EnergyElectric 1
Water 1
OreMineral 1
WorkMaintenance 1
->
Clay 2

## Properties

mandatesNeeded=7
levelNeeded=1
poolSize=9
pollutionArea=3

## Tags

mining

# Uranium Mill

## Construction

size=2

## Function

WorkTechnical 6
EnergyElectric 5
Water 15
OreUranium 5
->
Uranium 6

## Properties

mandatesNeeded=7
levelNeeded=5

## Tags

mining

# Gymnasium

## Construction

duration=3100
size=1

## Function

EnergyElectric 3
Water 6
WorkMaintenance 4
WorkAdministrative 1
->
HealthSocial 4
HealthPhysical 8

## Properties

mandatesNeeded=7
levelNeeded=5

## Tags

people

# ChemWorks

## Construction

size=2

## Function

Minerals 3
Water 4
EnergyElectric 5
WorkTechnical 2
WorkScientific 1
->
Chemicals 8
Sewage 2

## Properties

levelNeeded=5
pollutionArea=2

## Tags

industry

# BrineWorks

## Construction

size=1

## Function

EnergyElectric 6
WorkTechnical 2
->
Chemicals seawater/2
Minerals seawater/4

## Properties

marine=true
levelNeeded=6
pollutionArea=1

## Tags

industry

# Fertilizatron

## Construction

duration=1500
size=1

## Function

Chemicals 4
EnergyElectric 2
WorkTechnical 1
WorkEngineering 1
->
Fertilizer 12

## Properties

mandatesNeeded=10
levelNeeded=6
pollutionArea=1

## Tags

food
industry

# Academy

## Construction

duration=2700
size=2

## Function

Name: Basic operations

EnergyElectric 4
Water 2
WorkMaintenance 1
->
Sewage 1

## Function

Name: Social
Pool: true

WorkEducational 2
->
EducationSocial 10

## Function

Name: Math
Pool: true

WorkEducational 2
->
EducationMathematical 10

## Function

Name: Technical
Pool: true

WorkEducational 2
->
EducationTechnical 10

## Tags

education

## Properties

mandatesNeeded=10
levelNeeded=1
poolSize=8

# BioReactor

## Construction

size=2

## Function

WasteBio 3
Water 3
Chemicals 1
EnergyElectric 1
WorkTechnical 1
->
Polymers 5

## Properties

mandatesNeeded=10
levelNeeded=6

## Tags

industry

# BioFurnace

## Construction

size=3

## Function

WasteBio 10
WorkMaintenance 1
WorkTechnical 3
WorkEngineering 2
->
EnergyElectric 20

## Properties

mandatesNeeded=14
levelNeeded=7
pollutionArea=3

## Tags

energy


# MineralFurnace

## Construction

duration=3200
size=3

## Function

Name: Basic operations

EnergyElectric 4
WorkTechnical 3
WorkEngineering 1
->

## Function

Name: Glass
Pool: true

Silica 1
EnergyElectric 1
WorkMaintenance 1
->
Glass 1

## Function

Name: Ceramics
Pool: true

Clay 1
EnergyElectric 1 
WorkMaintenance 1
->
Ceramics 1

## Properties

mandatesNeeded=14
levelNeeded=7
poolSize=8

## Tags

industry

# Metalurgy

## Function

Metals 5
Minerals 2
EnergyElectric 9
WorkTechnical 1
->
StructuralAlloys 5

## Construction

size=2

## Properties

mandatesNeeded=14
levelNeeded=7

## Tags

industry

# CoreSplitter

## Construction

duration=3200
size=3

## Function

Uranium 5
WorkTechnical 4
WorkEngineering 2
Water 2
->
EnergyElectric 20
WasteNuclear 2

## Properties

mandatesNeeded=18
levelNeeded=9

## Tags

energy

# Nuclear Waste Depot

## Construction

size=3

## Function

WasteNuclear 6
WorkMaintenance 5
WorkTechnical 1
EnergyElectric 1
->

## Properties

mandatesNeeded=18
levelNeeded=9

## Tags

energy
