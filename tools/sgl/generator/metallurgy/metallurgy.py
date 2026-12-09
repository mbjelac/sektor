"""Writes Metallurgy variants 1-9 (<n>.sgl) into frontend/src/assets/buildings/Metallurgy/.
Variant 0 is left alone and is the template: its modules are copied from it.

The tile is a 3x3 grid of cells, each holding one module on a blue base: 4 welding modules,
1 storage, 2 silos and 2 grinders, dealt to the cells at random. Per variant:
- welding modules: 1 or 2 green rods, each turned up to 10 degrees off east-west or
  north-south, and always passing straight under the spark (only its place along its own length
  varies); random length and green-gray shade. The spark pulse and the 4 s hide/show of spark
  and rods get a random start per module;
- grinders: the warning bulb flashes with a random start per module;
- storage: 1-4 of the 6 rod layers are left off and 2-3 rods are taken from the new top layer.

Seeded by the variant number; rerunning reproduces the files. Run metallurgy_constructions.py
afterwards.
"""
import math
import os
import random
import re

DIRECTORY = os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/buildings/Metallurgy')
VARIANTS = range(1, 10)

CELL_CENTRES = (-100 / 3, 0, 100 / 3)
MODULE_COUNTS = {'welding': 4, 'storage': 1, 'silo': 2, 'grinder': 2}
HEADING_KINDS = {'silo ': 'silo', 'grinder ': 'grinder', 'inventory ': 'storage', None: 'welding'}

SCALE = 4 / 3  # the modules were drawn for a 4x4 grid and scaled up to the 3x3 one
ROD_SIZE = 0.8 * SCALE
ROD_COLOR = (0x7d, 0x8b, 0x7a)
ROD_LENGTHS = (8 * SCALE, 15.5 * SCALE)
ROD_ALONG = 2.5 * SCALE
ROD_TURN = 10
CORNER_BOX_INNER_EDGE = 3.6 * SCALE  # corner boxes plus the rod's own thickness
BASE_HALF_WIDTH = 11.5 * SCALE

SPARK_PULSE_STARTS = range(0, 250, 20)
HIDE_STARTS = range(20, 4000, 20)
BULB_STARTS = range(0, 700, 20)
STORAGE_LAYERS = 6
STORAGE_LAYERS_LEFT_OFF = (1, 4)
STORAGE_TOP_RODS_TAKEN = (2, 3)

NUMBER = r'(-?\d+(?:\.\d+)?)'
POSITION = re.compile(r'(?<![a-z])t\(' + NUMBER + ',' + NUMBER + ',' + NUMBER + r'\)')


def main():
    floor, blocks = read_template(os.path.join(DIRECTORY, '0.sgl'))
    for variant in VARIANTS:
        random.seed(variant)
        with open(os.path.join(DIRECTORY, f'{variant}.sgl'), 'w') as file:
            file.write(variant_text(floor, blocks))


def read_template(path):
    floor = []
    blocks = {}
    current = None
    for line in open(path).read().split('\n'):
        heading = re.match(r'(\w+ )?module at \(([-\d.]+),([-\d.]+)\)', line)
        if heading:
            kind = HEADING_KINDS[heading[1]]
            current = None
            if kind not in blocks:
                current = [line, (float(heading[2]), float(heading[3])), []]
                blocks[kind] = current
            continue
        if current is not None:
            current[2].append(line)
        elif not blocks:
            floor.append(line)
    return [line for line in floor if line.strip()], blocks


def variant_text(floor, blocks):
    kinds = [kind for kind, count in MODULE_COUNTS.items() for _ in range(count)]
    random.shuffle(kinds)
    cells = [(x, y) for y in reversed(CELL_CENTRES) for x in CELL_CENTRES]
    lines = floor + ['']
    for cell, kind in zip(cells, kinds):
        heading, template_centre, body = blocks[kind]
        body = MODULE_VARIATIONS[kind](body, template_centre)
        lines.append(re.sub(r'\(.*\)', f'({number(cell[0])},{number(cell[1])})', heading))
        lines += [moved(line, cell[0] - template_centre[0], cell[1] - template_centre[1]) for line in body]
        lines += ['', '']
    return '\n'.join(lines).rstrip('\n') + '\n'


def welding_variation(body, centre):
    rod_lines = [line for line in body if is_welding_rod(line)]
    rod_centre_height = position(rod_lines[0])[2] + size(rod_lines[0])[2] / 2
    pulse_start = random.choice(SPARK_PULSE_STARTS)
    hide_start = random.choice(HIDE_STARTS)
    show = f'ashow({hide_start},4000,{4000 - hide_start})'
    directions = [0, 90] if random.random() < 0.5 else [random.choice((0, 90))]
    rods = [welding_rod(centre, rod_centre_height, direction, show) for direction in directions]
    result = []
    for line in body:
        if is_welding_rod(line):
            result += rods
            rods = []
            continue
        line = re.sub(r'(acg\(#[0-9a-f]+,125,0,)\d+\)', lambda match: f'{match[1]}{pulse_start})', line)
        line = re.sub(r'ashow\([^)]*\)', show, line)
        result.append(line)
    return result


def is_welding_rod(line):
    return line.startswith('pri6') and ',15,90)' in line


def welding_rod(centre, centre_height, direction, show):
    while True:
        heading = direction + random.uniform(-ROD_TURN, ROD_TURN)
        length = random.uniform(*ROD_LENGTHS)
        along = random.uniform(-ROD_ALONG, ROD_ALONG)
        if rod_is_clear(heading, length, along):
            break
    x = centre[0] + along * math.cos(math.radians(heading))
    y = centre[1] - along * math.sin(math.radians(heading))
    return (f'pri6 s({number(ROD_SIZE)},{number(ROD_SIZE)},{number(length)}) '
            f't({number(x)},{number(y)},{number(centre_height - length / 2)}) '
            f'r({number(heading)},15,90) c({rod_color()}) {show}')


# A rod must stay on the base and off the corner boxes, which leave only a cross open.
def rod_is_clear(heading, length, along):
    for step in range(101):
        distance = along - length / 2 + length * step / 100
        x = distance * math.cos(math.radians(heading))
        y = -distance * math.sin(math.radians(heading))
        if abs(x) > CORNER_BOX_INNER_EDGE and abs(y) > CORNER_BOX_INNER_EDGE:
            return False
        if abs(x) > BASE_HALF_WIDTH or abs(y) > BASE_HALF_WIDTH:
            return False
    return True


def rod_color():
    lightness = random.uniform(0.65, 1.35)
    return '#' + ''.join('%02x' % max(0, min(255, round(channel * lightness + random.uniform(-8, 8))))
                         for channel in ROD_COLOR)


def grinder_variation(body, centre):
    start = random.choice(BULB_STARTS)
    result = []
    for line in body:
        line = re.sub(r'act\(#ff0000,0,300,700\)', f'act(#ff0000,{start},300,{700 - start})', line)
        line = re.sub(r'ash\(100,20,260,0,440\)', f'ash(100,20,260,{start},440)', line)
        result.append(line)
    return result


def storage_variation(body, centre):
    rod_heights = sorted({position(line)[2] for line in body if line.startswith('pri6')})
    layers = STORAGE_LAYERS - random.randint(*STORAGE_LAYERS_LEFT_OFF)
    top_rods = [line for line in body if line.startswith('pri6') and position(line)[2] == rod_heights[layers - 1]]
    taken = set(random.sample(top_rods, random.randint(*STORAGE_TOP_RODS_TAKEN)))
    return [line for line in body
            if not (line.startswith('pri6') and (position(line)[2] > rod_heights[layers - 1] or line in taken))]


def unchanged(body, centre):
    return body


MODULE_VARIATIONS = {'welding': welding_variation, 'grinder': grinder_variation,
                     'storage': storage_variation, 'silo': unchanged}


def moved(line, dx, dy):
    return POSITION.sub(lambda match: f't({number(float(match[1]) + dx)},{number(float(match[2]) + dy)},{match[3]})',
                        line, count=1)


def position(line):
    match = POSITION.search(line)
    return [float(match[1]), float(match[2]), float(match[3])]


def size(line):
    return [float(value) for value in re.search(r'(?<![a-z])s\(([-\d.,]+)\)', line)[1].split(',')]


def number(value):
    return '0' if abs(value) < 0.0005 else ('%.3f' % value).rstrip('0').rstrip('.')


if __name__ == '__main__':
    main()
