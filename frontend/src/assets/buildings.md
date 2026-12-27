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

Name: Essentials

Water 2
FoodRaw 5
FoodProcessed 3
EnergyElectric 4
EducationElementary 3
->
Sewage 6

## Function

Name: Other Essentials

HealthPhysical 3
->
Hapiness 1

## Function

HealthMental 3
->
Hapiness 1

## Function

Togetherness 3
->
Hapiness 1

## Function

Childcare 2
->
Hapiness 1

## Function

Spirituality 3
->
Hapiness 1

## Function

Culture 3
->
Hapiness 1

## Function

Play 3
->
Hapiness 1

## Function

KnowledgeGeneral 3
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

# WindFarm

## Construction

duration=1200
size=1

## Function

WorkTechnical 1
->
EnergyElectric wind/2

## Tags

energy

# Park

## Function

Water 3
WorkMaintenance 2
->
Play 2 pollution
Spirituality 1 pollution
Togetherness 3 pollution

## Properties

levelNeeded=2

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
ImportExport 100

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
ElectricResonance 40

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

## Properties

levelNeeded=2

## Tags

industry

# Library

## Construction

size=1

## Function

EnergyElectric 1
WorkEducational 1
WorkAdministrative 1
->
Culture 1
KnowledgeGeneral 3
Togetherness 1

## Properties

mandatesNeeded=2
levelNeeded=2

## Tags

people

# SunCatcher

## Construction

duration=1375
size=1

## Function

WorkTechnical 1
->
EnergyElectric insolation/2

## Properties

mandatesNeeded=2
levelNeeded=2

## Tags

energy

# Methanizer

## Construction

size=1

## Function

Sewage 8
WorkTechnical 1
WorkMaintenance 1
->
EnergyElectric 12
Fertilizer 2

## Properties

levelNeeded=3
pollutionArea=1

## Tags

energy

# HydroCell

## Construction

duration=3000
size=2

## Function

Water 6
Chemicals 2
WorkTechnical 2
WorkEngineering 1
->
EnergyElectric 20

## Properties

levelNeeded=4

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
Togetherness 8 pollution
Play 1 pollution

## Properties

mandatesNeeded=2
levelNeeded=4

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
levelNeeded=2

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
levelNeeded=3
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
levelNeeded=5

# Arena

## Construction

size=2

## Function

EnergyElectric 10
WorkAdministrative 2
->
Togetherness 20

## Properties

mandatesNeeded=4
levelNeeded=5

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
EducationElementary 12
Sewage 2

## Properties

mandatesNeeded=4
levelNeeded=2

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
levelNeeded=3
showFloor=false
pollutionArea=3
poolSize=4

## Tags

mining

# Refinery

## Construction

size=3

## Function

Name: Basic operations

WorkTechnical 3
WorkEngineering 2
->

## Function

Name: Metals
Pool: true

EnergyElectric 2
Water 2
OreMetal 1
->
Metals 2

## Function

Name: Minerals
Pool: true

EnergyElectric 1
Water 1
OreMineral 1
->
Minerals 2

## Function

Name: Uranium
Pool: true

EnergyElectric 1
Water 2
OreUranium 1
->
Uranium 2

## Properties

mandatesNeeded=7
levelNeeded=3
pollutionArea=4
poolSize=6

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
Togetherness 4
HealthPhysical 8
Play 6

## Properties

mandatesNeeded=7
levelNeeded=7

## Tags

people

# ChemWorks

## Construction

duration=2200
size=2

## Function

Minerals 4
Water 8
EnergyElectric 10
WorkTechnical 2
WorkEngineering 1
->
Chemicals 10
Sewage 2

## Properties

levelNeeded=4
pollutionArea=3

## Tags

industry


# BrineWorks

## Function

EnergyElectric 6
WorkTechnical 2
WorkEngineering 1
->
Chemicals seawater/2
Minerals seawater/4

## Properties

marine=true
levelNeeded=6
pollutionArea=2

## Tags

industry

# Fertilizatron

## Construction

duration=1500
size=2

## Function

Chemicals 4
EnergyElectric 2
WorkTechnical 1
WorkEngineering 1
->
Fertilizer 12

## Properties

mandatesNeeded=10
levelNeeded=4
pollutionArea=1

## Tags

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
EducationSocial 12

## Function

Name: Math
Pool: true

WorkEducational 2
->
EducationMathematical 12

## Function

Name: Technical
Pool: true

WorkEducational 2
->
EducationTechnical 12

## Tags

education

## Properties

mandatesNeeded=10
levelNeeded=3
poolSize=8

# BioReactor

## Construction

duration=2700
size=2

## Function

WasteBio 10
Water 6
Chemicals 3
EnergyElectric 6
WorkTechnical 2
WorkEngineering 1
->
Composites 15

## Properties

mandatesNeeded=10
levelNeeded=7

## Tags

industry

# BioFurnace

## Construction

size=1

## Function

WasteBio 4
WorkMaintenance 1
WorkTechnical 1
->
EnergyElectric 8

## Properties

mandatesNeeded=14
levelNeeded=5
pollutionArea=1

## Tags

energy


# HeatWell

## Construction

duration=1600
size=1

## Function

Water 2
WorkTechnical 1
WorkEngineering 1
->
EnergyElectric geothermal

## Properties

levelNeeded=6

## Tags

energy

# HaloArray

## Construction

duration=2200
size=3

## Function

Composites 3
WorkScientific 2
WorkEngineering 2
WorkTechnical 2
->
EnergyElectric 50

## Properties

levelNeeded=7

## Tags

energy

# Metallurgy

## Construction

size=3
duration=2200

## Function

Metals 10
Minerals 2
Chemicals 4
Water 10
EnergyElectric 14
WorkEngineering 1
WorkTechnical 3
->
Structurals 15

## Properties

mandatesNeeded=14
levelNeeded=6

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
EnergyElectric 90
WasteNuclear 2

## Properties

mandatesNeeded=18
levelNeeded=8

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
levelNeeded=8

## Tags

energy


# RoboFab

## Construction

duration=2200
size=2

## Function

Structurals 3
Composites 10
Chemicals 5
WorkEngineering 4
WorkTechnical 4
EnergyElectric 10
->
Robotics 10

## Tags

industry

## Properties

levelNeeded=9


# Constructor

## Function

Chemicals 1
Structurals 10
Composites 10
Robotics 6
WorkEngineering 2
WorkTechnical 4
EnergyElectric 15
->
Construction 100

## Construction

size=3
duration=2200

## Tags

industry

## Properties

levelNeeded=9
