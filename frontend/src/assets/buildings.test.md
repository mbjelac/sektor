# Destroy

# TestFactory

## Function

Water 3
Energy 1
->
Food soil

## Tags

food
water

# TestMine

## Function

Energy 4
->
Ore ore

## Properties

showFloor=false

## Tags

food
industry

# TestHouse

## Function

Name: Living
Food 2
Water 1
->
Work 3

## Tags

food

# TestProcessor

## Function

Food 2
->
Wood 3

## Tags

food

# TestRefinery

## Function

Ore 5
Water 4
Energy 3
Wood 2
Stone 1
->
Metal 6
Fuel 3

## Tags

food

# TestWorkshop

## Function

Name: Tool making
Ore 4
->
Metal ore

## Function

Name: Cart making
Wood 3
->
Fuel wind

## Tags

food

# TestClinic

## Function

Care 2
->
Work 4

## Tags

food

# TestCarer

## Function

Food 1
->
Care 4

## Tags

food

# TestReactor

## Function

Name: Power making
Water 2
->
Energy 5

## Function

Name: Cooling
Energy 1
->
Water 1

## Tags

food

# TestTower

## Function

Energy 2
->
Work 1

## Properties

mandatesNeeded=5
levelNeeded=3

## Tags

food

# TestPress

## Function

Energy 1
->
Metal 1
Fuel 1
Wood 1

## Properties

mandatesNeeded=6
levelNeeded=3

## Tags

mining

# TestFoundry

## Function

Energy 1
->
Water 1
Energy 1
Food 1
Ore 1
Metal 1

## Properties

mandatesNeeded=6
levelNeeded=3

## Tags

mining
energy

# TestHabitat

## Function

Name: Living well

Care 2
->
Hapiness 5

## Tags

food

# TestSmokestack

## Function

Energy 2
->
Fuel 1

## Properties

pollutionArea=2

## Tags

industry

# TestPurifier

## Function

Energy 1
->
Water 7 pollution

## Tags

industry

# TestOrchard

## Function

Water 1
->
Food soil/3

## Tags

industry

# TestHub

## Function

->
ImportExport 100

## Tags

food
industry

# TestKiln

## Construction

size=4

## Function

Name: Bricks
Pool: true

Stone 2
->
Metal 1

## Function

Name: Tiles
Pool: true

Stone 1
->
Fuel 2

## Function

Name: Pots
Pool: true

Ore 1
->
Food 1

## Properties

poolSize=5

## Tags

food

# TestSkyscraper

## Function

->
Wood 1

## Properties

levelNeeded=99

## Tags

industry
