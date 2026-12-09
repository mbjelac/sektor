"""Writes <n>.construction.sgl next to every Metallurgy variant <n>.sgl (0-9).

- Welding modules: the base rises in 600 ms; then each corner box rises in 600 ms, after a
  random 100-600 ms more, and its tilted box and pyramid appear when it is up. Cords, sockets,
  discs, hexagons, spark, rods and slabs are left out. Scaffolding up to the tilted boxes' top edge.
- Silos: panels, pipes and the blue inner cylinder are left out; the white cylinders, hollowed,
  rise in 2 s; five pastel-lime slabs inside appear one by one, 200 ms apart. Scaffolding just
  above the silo top.
- Grinders: bulb, cone and spin are left out; a floor disc fills the rim and the hub reaches down
  to it; rim, hub, six pale green plates (bottom to top) and the arms appear 200 ms apart.
- Storage: rods are left out.

Everything is done by 2000 ms, so buildings.md has duration=2200. Seeded by 61 + the variant
number; rerun it after metallurgy.py or any edit of a variant.
"""
import math
import os
import random
import re

DIRECTORY = os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/buildings/Metallurgy')
VARIANTS = range(0, 10)
HEADING_KINDS = {'silo ': 'silo', 'grinder ': 'grinder', 'inventory ': 'storage', None: 'welding'}

FLOOR_TOP = 1
HIDDEN_TOP = -0.5
SHOWN_FOR = 10000
BASE_COLOR = '#5e7fa6'
SCAFFOLD_COLOR = '#b64d07'

WELDING_SLOWDOWN = 2  # welding modules take about as long as silos and grinders
BASE_RISE = 300 * WELDING_SLOWDOWN
CORNER_BOX_RISE = 300 * WELDING_SLOWDOWN
CORNER_BOX_DELAYS = (50, 300)
WELDING_SCAFFOLD_REACH = 14.5
TILT = 20

SILO_RISE = 2000
SILO_SLAB_OFFSETS = (-4.8, -2.4, 0, 2.4, 4.8)
SILO_SLAB_THICKNESS = 0.4
SILO_SLAB_MARGIN = 0.4
SILO_SLAB_HEIGHT_SHARE = 0.4
SILO_SLAB_COLOR = '#c5e384'
SILO_SCAFFOLD_GAP = 1.5
SILO_SCAFFOLD_ABOVE = 2.3
HOLLOW_SHARE = 0.9

GRINDER_STEP = 200
GRINDER_FLOOR_HEIGHT = 0.5
GRINDER_FLOOR_COLOR = '#c8c8c8'
PLATE_COUNT = 6
PLATE_THICKNESS = 0.25
PLATE_GAP = 0.25
PLATE_LARGEST = 19
PLATE_SHRINK = 2.1
PLATE_COLOR = '#c1e1c1'

NUMBER = r'(-?\d+(?:\.\d+)?)'
POSITION = re.compile(r'(?<![a-z])t\(' + NUMBER + ',' + NUMBER + ',' + NUMBER + r'\)')


def main():
    for variant in VARIANTS:
        random.seed(61 + variant)
        floor, modules = read_variant(os.path.join(DIRECTORY, f'{variant}.sgl'))
        lines = floor + ['']
        for kind, centre, heading, body in modules:
            lines.append(heading)
            lines += MODULE_CONSTRUCTIONS[kind](body, centre)
            lines += ['', '']
        with open(os.path.join(DIRECTORY, f'{variant}.construction.sgl'), 'w') as file:
            file.write('\n'.join(lines).rstrip('\n') + '\n')


def read_variant(path):
    floor = []
    modules = []
    for line in open(path).read().split('\n'):
        heading = re.match(r'(\w+ )?module at \(([-\d.]+),([-\d.]+)\)', line)
        if heading:
            modules.append((HEADING_KINDS[heading[1]], (float(heading[2]), float(heading[3])), line, []))
        elif line.strip():
            (modules[-1][3] if modules else floor).append(line)
    return floor, modules


def welding_construction(body, centre):
    base = module_base(body)
    lines = [risen(base, size(base)[2], FLOOR_TOP + size(base)[2], 0, BASE_RISE)]
    corner_boxes = [line for line in body if line.startswith('pri4') and color(line) == '#a0a0a0']
    tilted_boxes = [line for line in body if line.startswith('pri4') and color(line) == '#787878']
    pyramids = [line for line in body if line.startswith('pyr4')]
    for corner_box in corner_boxes:
        start = BASE_RISE + WELDING_SLOWDOWN * random.randrange(CORNER_BOX_DELAYS[0], CORNER_BOX_DELAYS[1] + 1, 10)
        height = size(corner_box)[2]
        corner = quadrant(corner_box, centre)
        lines.append('')
        lines.append(risen(corner_box, height, position(corner_box)[2] + height, start, CORNER_BOX_RISE))
        lines += [f'{part} ashow({start + CORNER_BOX_RISE},{SHOWN_FOR})'
                  for part in tilted_boxes + pyramids if quadrant(part, centre) == corner]
    lines.append('')
    lines += scaffolding(centre, WELDING_SCAFFOLD_REACH, max(top_edge(box) for box in tilted_boxes))
    return lines


def top_edge(tilted_box):
    side = 0.7071 * size(tilted_box)[0]
    height = size(tilted_box)[2]
    middle = position(tilted_box)[2] + height / 2
    return middle + height / 2 * math.cos(math.radians(TILT)) + side / 2 * math.sin(math.radians(TILT))


def silo_construction(body, centre):
    base = module_base(body)
    base_top = FLOOR_TOP + size(base)[2]
    cylinders = [line for line in body if line.startswith('cyl') and color(line) == '#ffffff' and size(line)[0] == 16]
    silo_top = max(position(cylinder)[2] + size(cylinder)[2] for cylinder in cylinders)
    lines = [base, '']
    for cylinder in cylinders:
        height = size(cylinder)[2]
        hollowed = cylinder.replace(' c(', f' h({round(HOLLOW_SHARE * 100)}) c(', 1)
        lines.append(risen(hollowed, height, position(cylinder)[2] + height, 0, SILO_RISE))
    lines.append('')
    inner_radius = size(cylinders[0])[0] / 2 * HOLLOW_SHARE
    slab_height = SILO_SLAB_HEIGHT_SHARE * (silo_top - base_top)
    for index, offset in enumerate(SILO_SLAB_OFFSETS):
        far_side = abs(offset) + SILO_SLAB_THICKNESS / 2
        width = 2 * (math.sqrt(inner_radius ** 2 - far_side ** 2) - SILO_SLAB_MARGIN)
        lines.append(f'pri4 s({number(SILO_SLAB_THICKNESS / 0.7071)},{number(width / 0.7071)},{number(slab_height)}) '
                     f't({number(centre[0] + offset)},{number(centre[1])},{number(base_top)}) '
                     f'c({SILO_SLAB_COLOR}) ashow({200 * (index + 1)},{SHOWN_FOR})')
    lines.append('')
    lines += scaffolding(centre, size(cylinders[0])[0] / 2 + SILO_SCAFFOLD_GAP, silo_top + SILO_SCAFFOLD_ABOVE)
    return lines


def grinder_construction(body, centre):
    base = module_base(body)
    base_top = FLOOR_TOP + size(base)[2]
    floor_top = base_top + GRINDER_FLOOR_HEIGHT
    rim = next(line for line in body if line.startswith('cyl') and 'h(90)' in line)
    hub = next(line for line in body if line.startswith('cyl') and color(line) == BASE_COLOR)
    arms = [re.sub(r' ar\([^)]*\)', '', line) for line in body if line.startswith('pri4') and color(line) == '#787878']
    floor_diameter = size(rim)[0] * HOLLOW_SHARE - 0.1
    hub_top = position(hub)[2] + size(hub)[2]
    lengthened_hub = re.sub(r'(?<![a-z])s\([^)]*\)', f's({number(size(hub)[0])},{number(size(hub)[1])},{number(hub_top - floor_top)})', hub, count=1)
    lines = [base,
             f'cyl s({number(floor_diameter)},{number(floor_diameter)},{number(GRINDER_FLOOR_HEIGHT)}) '
             f't({number(centre[0])},{number(centre[1])},{number(base_top)}) c({GRINDER_FLOOR_COLOR})',
             f'{rim} ashow({GRINDER_STEP},{SHOWN_FOR})',
             f'{with_height(lengthened_hub, floor_top)} ashow({2 * GRINDER_STEP},{SHOWN_FOR})',
             '']
    for index in range(PLATE_COUNT):
        diameter = PLATE_LARGEST - PLATE_SHRINK * index
        bottom = floor_top + PLATE_GAP + index * (PLATE_THICKNESS + PLATE_GAP)
        lines.append(f'cyl s({number(diameter)},{number(diameter)},{number(PLATE_THICKNESS)}) '
                     f't({number(centre[0])},{number(centre[1])},{number(bottom)}) '
                     f'c({PLATE_COLOR}) ashow({(index + 3) * GRINDER_STEP},{SHOWN_FOR})')
    lines.append('')
    lines += [f'{arm} ashow({(PLATE_COUNT + 3) * GRINDER_STEP},{SHOWN_FOR})' for arm in arms]
    return lines


def storage_construction(body, centre):
    return [line for line in body if not line.startswith('pri6')]


MODULE_CONSTRUCTIONS = {'welding': welding_construction, 'silo': silo_construction,
                        'grinder': grinder_construction, 'storage': storage_construction}


def module_base(body):
    return next(line for line in body
                if line.startswith('pri4') and color(line) == BASE_COLOR and position(line)[2] == FLOOR_TOP)


# A body rising out of the ground starts with its top just under the floor and rises into place.
def risen(line, height, top, start, duration):
    lowered = HIDDEN_TOP - height
    return f'{with_height(line, lowered)} at(0,0,{number(top - height - lowered)},{duration},{SHOWN_FOR},{start})'


# WaterWells scaffolding: four posts on the centre lines, two crossbars across their tops.
def scaffolding(centre, reach, bar_top):
    post_height = bar_top - 0.65 + 1
    bar_length = number(2 * (reach + 0.55) / 0.7071)
    x, y = centre
    return [f'pri4 s(2,{bar_length},2) t({number(x)},{number(y)},{number(bar_top - 2)}) c({SCAFFOLD_COLOR})',
            f'pri4 s({bar_length},2,2) t({number(x)},{number(y)},{number(bar_top - 2)}) c({SCAFFOLD_COLOR})',
            f'pri4 s(2,2,{number(post_height)}) t({number(x - reach)},{number(y)},-1) c({SCAFFOLD_COLOR})',
            f'pri4 s(2,2,{number(post_height)}) t({number(x + reach)},{number(y)},-1) c({SCAFFOLD_COLOR})',
            f'pri4 s(2,2,{number(post_height)}) t({number(x)},{number(y - reach)},-1) c({SCAFFOLD_COLOR})',
            f'pri4 s(2,2,{number(post_height)}) t({number(x)},{number(y + reach)},-1) c({SCAFFOLD_COLOR})']


def quadrant(line, centre):
    return position(line)[0] > centre[0], position(line)[1] > centre[1]


def with_height(line, height):
    return POSITION.sub(lambda match: f't({match[1]},{match[2]},{number(height)})', line, count=1)


def position(line):
    match = POSITION.search(line)
    return [float(match[1]), float(match[2]), float(match[3])]


def size(line):
    return [float(value) for value in re.search(r'(?<![a-z])s\(([-\d.,]+)\)', line)[1].split(',')]


def color(line):
    return re.search(r'c\((#[0-9a-f]+)\)', line)[1]


def number(value):
    return '0' if abs(value) < 0.0005 else ('%.3f' % value).rstrip('0').rstrip('.')


if __name__ == '__main__':
    main()
