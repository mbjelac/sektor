"""Writes FoodProcessor variants 1-9 (<n>.sgl and <n>.construction.sgl) into
frontend/src/assets/buildings/FoodProcessor/. Variant 0 is left alone.

The tile is a 4x4 grid of modules (centres at -35, -12, 12, 35), as in 0.sgl. Per variant:
- the 3 silos and 3 chimney modules of 0.sgl go to random cells, the other 10 are tanks, which
  get 0.sgl's 10 tank greens in random order;
- a silo's triangle panel faces outward when the silo is on the edge (a random outward side in a
  corner), and a random side otherwise;
- each chimney module gets the three chimneys (20, 15 and 11 high) in random slots, each with its
  own steam timing as in 0.sgl;
- the thick blue pipes between modules stay where they are in 0.sgl;
- 40-50 sand boxes stand on the floor anywhere off the module bases (along the edge or between
  modules), never on a thick blue pipe's footprint nor on another box.

The construction follows 0.construction.sgl: every module rises with a start of 0, 300, 600 or
900 (four modules each, dealt at random), tanks and silos as hollow cylinders, chimney modules
with their chimney bases rising and the chimney tubes appearing 20-360 ms after the rise ends;
scaffolding is shown from the start; pipes, boxes, domes, panels, bands, greens and steam are
left out. Seeded by the variant number; rerunning reproduces the files.
"""
import os
import random

OUTPUT_DIRECTORY = os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/buildings/FoodProcessor')
VARIANTS = range(1, 10)

CELL_CENTRES = (35, 12, -12, -35)
CELLS = [(x, y) for x in CELL_CENTRES for y in CELL_CENTRES]
EDGE = 35
SILOS = 3
CHIMNEY_MODULES = 3
TANK_GREENS = ['#34c128', '#4bc715', '#4f9b1b', '#5ad40e', '#4d9c2d',
               '#64a11a', '#659e32', '#40c831', '#63c931', '#38d618']

BASE_HALF_WIDTH = 0.7071 * 24 / 2
FLOOR_HALF_WIDTH = 0.7071 * 141 / 2
FLOOR_TOP = 0.575

# Thick blue pipes of 0.sgl, by the cell whose group they follow: (length, x, y, base z, along).
PIPES = {
    (35, 35): [(8, 35, 23.4, 2.5, 'y')],
    (35, 12): [(9, 35, -0.175, 2, 'y')],
    (35, -12): [(8, 23.6, -12, 2.5, 'x')],
    (12, 35): [(8, 12, 23.4, 2.5, 'y')],
    (12, 12): [(9, 12, -0.175, 2, 'y')],
    (12, -12): [(8, 12, -23.6, 2.5, 'y'), (9, 0.175, -12, 2, 'x')],
    (-12, 35): [(8, -12, 23.4, 2.5, 'y'), (8, -23.4, 35, 2.5, 'x')],
    (-12, 12): [(8, -23.4, 12, 2.5, 'x')],
    (-12, -12): [(8, -12, -23.6, 2.5, 'y')],
    (-12, -35): [(8, -23.4, -35, 2.5, 'x')],
    (-35, 35): [(8, -35, 23.4, 2.5, 'y')],
    (-35, 12): [(9, -35, -0.175, 2, 'y')],
    (-35, -12): [(8, -35, -23.6, 2.5, 'y')],
    (-35, -35): [(9, 25.175, -35, 2, 'x')],
}
PIPE_RADIUS = 3

# Panel side: (spin about the vertical, offset from the silo's centre). Spin 90 turns east to south.
PANEL_SIDES = {
    'east': (0, (4.575, 0)),
    'south': (90, (0, -4.575)),
    'west': (180, (-4.575, 0)),
    'north': (270, (0, 4.575)),
}

# Chimney slots (offset from the module centre, direction its small blue pipe sticks out).
CHIMNEY_SLOTS = [((0, 4), (0, 1)), ((-3.464, -2), (-1, 0)), ((3.464, -2), (1, 0))]
CHIMNEY_HEIGHTS = (20, 15, 11)
CHIMNEY_BASE_HEIGHTS = {20: 6, 15: 4.5, 11: 3.3}
STEAM = {20: ('2,1,20', 6000), 15: ('-1,2,16', 5100), 11: ('1,-2,12', 4200)}
CHIMNEY_FOOT = 11.025

BOX_COUNT_RANGE = (40, 50)
BOX_SIZE_RANGE = (2.8, 5)
BOX_CLEARANCE = 0.3
BOX_ATTEMPTS = 20000
BOX_COLORS = ['#debe82', '#e1c897', '#dbb671', '#dfc189', '#dcba79', '#dbb773', '#e4d0a9',
              '#ddbc7e', '#dec085', '#e3cba0', '#e3cda3', '#ddbd7f', '#e1c797', '#e5d1ad',
              '#e4d0aa', '#e5d3b0', '#dcba78', '#debe83', '#e1c795', '#e0c38d', '#e0c48f',
              '#dbb670', '#e1c694', '#e2c99b', '#dcb875', '#e4d1ab', '#e2ca9c', '#e0c38e',
              '#e6d4b2', '#dbb772', '#ddbc7d', '#e6d4b3', '#dcb976', '#ddbb7a', '#e3cda2']

RISE_STARTS = [0, 300, 600, 900]
RISE_TIME = 2000
CHIMNEY_SHOW_DELAYS = range(20, 361, 20)
DURATION_MARGIN = 200
SCAFFOLD_POST_OFFSET = 9.3
SCAFFOLD_HEIGHTS = {'tank': 22, 'silo': 23.5, 'chimney': 34}


def main():
    latest = 0
    for variant in VARIANTS:
        generator = random.Random(variant)
        kinds = ['silo'] * SILOS + ['chimney'] * CHIMNEY_MODULES + ['tank'] * (len(CELLS) - SILOS - CHIMNEY_MODULES)
        generator.shuffle(kinds)
        greens = list(TANK_GREENS)
        generator.shuffle(greens)
        starts = RISE_STARTS * (len(CELLS) // len(RISE_STARTS))
        generator.shuffle(starts)
        modules = []
        for cell, kind in zip(CELLS, kinds):
            module = {'cell': cell, 'kind': kind}
            if kind == 'tank':
                module['green'] = greens.pop()
            elif kind == 'silo':
                module['side'] = generator.choice(outward_sides(cell) or list(PANEL_SIDES))
            else:
                heights = list(CHIMNEY_HEIGHTS)
                generator.shuffle(heights)
                module['heights'] = heights
            modules.append(module)
        boxes = place_boxes(generator)
        write(f'{variant}.sgl', finished_sections(modules, boxes))
        construction, variant_latest = construction_sections(modules, starts, generator)
        write(f'{variant}.construction.sgl', construction)
        latest = max(latest, variant_latest)
        print(f'{variant}: silos {[module["cell"] for module in modules if module["kind"] == "silo"]}, '
              f'chimneys {[module["cell"] for module in modules if module["kind"] == "chimney"]}, '
              f'{len(boxes)} boxes, construction done at {variant_latest}')
    print(f'latest {latest} -> duration={latest + DURATION_MARGIN}')


def outward_sides(cell):
    x, y = cell
    sides = []
    if x == EDGE:
        sides.append('east')
    if x == -EDGE:
        sides.append('west')
    if y == EDGE:
        sides.append('north')
    if y == -EDGE:
        sides.append('south')
    return sides


def place_boxes(generator):
    count = generator.randint(*BOX_COUNT_RANGE)
    obstacles = [(x - BASE_HALF_WIDTH, y - BASE_HALF_WIDTH, x + BASE_HALF_WIDTH, y + BASE_HALF_WIDTH) for x, y in CELLS]
    obstacles += [pipe_footprint(pipe) for pipes in PIPES.values() for pipe in pipes]
    boxes = []
    for _ in range(BOX_ATTEMPTS):
        if len(boxes) == count:
            break
        size = round(generator.uniform(*BOX_SIZE_RANGE), 3)
        half_width = 0.7071 * size / 2
        reach = FLOOR_HALF_WIDTH - BOX_CLEARANCE - half_width
        x = round(generator.uniform(-reach, reach), 3)
        y = round(generator.uniform(-reach, reach), 3)
        footprint = (x - half_width, y - half_width, x + half_width, y + half_width)
        taken = obstacles + [box['footprint'] for box in boxes]
        if any(overlaps(footprint, other) for other in taken):
            continue
        boxes.append({'size': size, 'x': x, 'y': y, 'footprint': footprint, 'color': generator.choice(BOX_COLORS)})
    if len(boxes) < count:
        raise RuntimeError(f'only {len(boxes)} of {count} boxes fit')
    return boxes


def pipe_footprint(pipe):
    length, x, y, _, along = pipe
    if along == 'x':
        return x - length / 2, y - PIPE_RADIUS, x + length / 2, y + PIPE_RADIUS
    return x - PIPE_RADIUS, y - length / 2, x + PIPE_RADIUS, y + length / 2


def overlaps(footprint, other):
    return (footprint[0] < other[2] + BOX_CLEARANCE and other[0] < footprint[2] + BOX_CLEARANCE and
            footprint[1] < other[3] + BOX_CLEARANCE and other[1] < footprint[3] + BOX_CLEARANCE)


def finished_sections(modules, boxes):
    sections = [['pri4 s(141,141,1) t(0,0,-0.425) c(#c9c1bd)']]
    for module in modules:
        x, y = module['cell']
        lines = base_lines(x, y)
        if module['kind'] == 'tank':
            sections.append(lines + tank_lines(x, y, module['green']) + pipe_lines(module['cell']))
        elif module['kind'] == 'silo':
            sections.append(lines + silo_lines(x, y, module['side']) + pipe_lines(module['cell']))
        else:
            sections.append(lines + [f'cyl s(16,16,1) t({at(x, y)},10.025) c(#ededed)'])
            for (slot, direction), height in zip(CHIMNEY_SLOTS, module['heights']):
                sections.append(chimney_lines(x + slot[0], y + slot[1], direction, height))
            if PIPES.get(module['cell']):
                sections.append(pipe_lines(module['cell']))
    for side in ('east', 'west', 'north', 'south', 'between'):
        lines = [box_line(box) for box in boxes if box_side(box) == side]
        if lines:
            sections.append(lines)
    return sections


def base_lines(x, y):
    return [
        f'pri4 s(24,24,7) t({at(x, y)},3.025) c(#eb5e00)',
        f'pri4 s(20,20,7) t({at(x, y)},-1.975) c(#878787)',
    ]


def tank_lines(x, y, green):
    return [
        f'cyl s(16,16,15) t({at(x, y)},3.625) r(0,0,0) c(#ededed)',
        f'cyl s(17,17,2) t({at(x, y)},15.65) r(0,0,0) c(#a33900)',
        f'cyl s(17,17,2) t({at(x, y)},12.65) r(0,0,0) c(#a33900)',
        f'cyl s(10,10,10) t({at(x, y)},13.25) r(0,0,0) c({green}) atr(0,0,-4,2000)',
    ]


def silo_lines(x, y, side):
    spin, (offset_x, offset_y) = PANEL_SIDES[side]
    return [
        f'cyl s(16,16,1) t({at(x, y)},10.025) c(#ededed)',
        f'cyl s(12,12,2) t({at(x, y)},10.675) c(#c0c0c0)',
        f'cyl s(10,10,10) t({at(x, y)},11.025) c(#ffffff)',
        f'sph s(10,10,10) t({at(x, y)},16.275) c(#ffffff)',
        f'pri3 s(5,5,1) t({at(x + offset_x, y + offset_y)},18.025) r({spin},45,90) c(#a33900)',
    ]


def chimney_lines(x, y, direction, height):
    base_height = CHIMNEY_BASE_HEIGHTS[height]
    pipe_height = base_height - 1
    pipe_x, pipe_y = x + 3 * direction[0], y + 3 * direction[1]
    elbow_x, elbow_y = x + 2.5 * direction[0], y + 2.5 * direction[1]
    elbow_rotation = 'r(0,90,0)' if direction[0] == 0 else 'r(0,90,90)'
    steam_move, steam_time = STEAM[height]
    steam_z = number(CHIMNEY_FOOT + height - 1.5)
    lines = [
        f'cyl s(4.5,4.5,{number(base_height)}) t({at(x, y)},{number(CHIMNEY_FOOT)}) c(#cdb994)',
        f'cyl s(3,3,{height}) t({at(x, y)},{number(CHIMNEY_FOOT)}) h(70) c(#cdb994)',
        f'cyl s(1,1,{number(pipe_height)}) t({at(pipe_x, pipe_y)},{number(CHIMNEY_FOOT)}) c(#00ffee)',
        f'sph s(1,1,1) t({at(pipe_x, pipe_y)},{number(CHIMNEY_FOOT + pipe_height - 0.5)}) c(#00ffee)',
        f'cyl s(1,1,1.5) t({at(elbow_x, elbow_y)},{number(CHIMNEY_FOOT + pipe_height - 0.75)}) {elbow_rotation} c(#00ffee)',
    ]
    for puff in range(3):
        start = puff * steam_time // 3
        lines.append(f'sph s(1.5) t({at(x, y)},{steam_z}) c(#ffffffcc) at1({steam_move},{steam_time},0,{start}) '
                     f'acg1(#ffffff00,{steam_time},0,{start}) as1(6,6,6,{steam_time},0,{start})')
    return lines


def pipe_lines(cell):
    lines = []
    for length, x, y, base_z, along in PIPES.get(cell, []):
        rotation = 'r(0,0,90)' if along == 'x' else 'r(0,90,0)'
        lines.append(f'cyl s(6,6,{length}) t({at(x, y)},{number(base_z)}) {rotation} c(#00ffee)')
    return lines


def box_side(box):
    if box['x'] > EDGE + BASE_HALF_WIDTH:
        return 'east'
    if box['x'] < -EDGE - BASE_HALF_WIDTH:
        return 'west'
    if box['y'] > EDGE + BASE_HALF_WIDTH:
        return 'north'
    if box['y'] < -EDGE - BASE_HALF_WIDTH:
        return 'south'
    return 'between'


def box_line(box):
    size = number(box['size'])
    return f'pri4 s({size},{size},{number(0.7071 * box["size"])}) t({at(box["x"], box["y"])},{number(FLOOR_TOP)}) c({box["color"]})'


def construction_sections(modules, starts, generator):
    sections = [['pri4 s(141,141,1) t(0,0,-0.425) c(#8a8481)']]
    latest = 0
    for module, start in zip(modules, starts):
        x, y = module['cell']
        rise = f'2000,10000,{start}'
        lines = [
            f'pri4 s(24,24,7) t({at(x, y)},-7.475) c(#eb5e00) at1(0,0,10.5,{rise})',
            f'pri4 s(20,20,7) t({at(x, y)},-1.975) c(#878787)',
        ]
        latest = max(latest, start + RISE_TIME)
        if module['kind'] == 'tank':
            sections.append(lines + [f'cyl s(16,16,15) t({at(x, y)},-15.5) r(0,0,0) h(60) c(#ededed) at1(0,0,19.125,{rise})'])
        elif module['kind'] == 'silo':
            sections.append(lines + [
                f'cyl s(16,16,1) t({at(x, y)},-0.475) c(#ededed) at1(0,0,10.5,{rise})',
                f'cyl s(12,12,2) t({at(x, y)},0.175) c(#c0c0c0) at1(0,0,10.5,{rise})',
                f'cyl s(10,10,10) t({at(x, y)},-10.5) h(90) c(#ffffff) at1(0,0,21.525,{rise})',
            ])
        else:
            sections.append(lines + [f'cyl s(16,16,1) t({at(x, y)},-0.475) c(#ededed) at1(0,0,10.5,{rise})'])
            for (slot, _), height in zip(CHIMNEY_SLOTS, module['heights']):
                chimney_x, chimney_y = x + slot[0], y + slot[1]
                base_height = CHIMNEY_BASE_HEIGHTS[height]
                base_z = -0.5 - base_height
                shown = start + RISE_TIME + generator.choice(CHIMNEY_SHOW_DELAYS)
                latest = max(latest, shown)
                sections.append([
                    f'cyl s(4.5,4.5,{number(base_height)}) t({at(chimney_x, chimney_y)},{number(base_z)}) c(#cdb994) '
                    f'at1(0,0,{number(CHIMNEY_FOOT - base_z)},{rise})',
                    f'cyl s(3,3,{height}) t({at(chimney_x, chimney_y)},{number(CHIMNEY_FOOT)}) h(70) c(#cdb994) ashow({shown},10000)',
                ])
    for module in modules:
        sections.append(scaffolding_lines(*module['cell'], SCAFFOLD_HEIGHTS[module['kind']]))
    return sections, latest


def scaffolding_lines(x, y, post_height):
    bar_z = number(post_height - 2)
    posts = [(x - SCAFFOLD_POST_OFFSET, y), (x + SCAFFOLD_POST_OFFSET, y),
             (x, y + SCAFFOLD_POST_OFFSET), (x, y - SCAFFOLD_POST_OFFSET)]
    return [
        f'pri4 s(2,28.304,2) t({at(x, y)},{bar_z}) c(#b64d07)',
        f'pri4 s(28.304,2,2) t({at(x, y)},{bar_z}) c(#b64d07)',
    ] + [f'pri4 s(2,2,{number(post_height)}) t({at(post_x, post_y)},-1) c(#b64d07)' for post_x, post_y in posts]


def at(x, y):
    return f'{number(x)},{number(y)}'


def number(value):
    text = ('%.3f' % value).rstrip('0').rstrip('.')
    return '0' if text == '-0' else text


def write(name, sections):
    with open(os.path.join(OUTPUT_DIRECTORY, name), 'w') as file:
        file.write('\n\n'.join('\n'.join(section) for section in sections) + '\n')


if __name__ == '__main__':
    main()
