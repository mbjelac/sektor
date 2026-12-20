# Generates the tropical elevations: frontend/src/assets/terrain/tropical/elevations/forested/<edge|middle>/<name>.sgl
#
# Each is made from the temperate elevation of the same name: the pri5 rocks become darker pri6 rocks standing in
# the same place, and the trees grow bigger and turn a bright tropical green. A tree that stood on a pri5 roof is set
# onto the pri6 roof under it. A tree in one triangle can stand on a rock kept in a neighbouring triangle, so the
# rocks of all four files of a variant are looked at.
#
# Run from anywhere: python3 tools/sgl/generator/terrain/tropical_elevations.py
import os
import random
import re

from outcrop import blend, rock_geometry, roof_height, inside

SEED = 7310
ROCK_DARKENING = 0.6
TREE_GROWTH = 1.5
ROCK_SIDES = 6
# Trees standing at least this high are on a rock roof; the rest are on the ground.
ROOF_TREE_HEIGHT = 1
TREE_COLOR_LOW = (0x3d, 0xbf, 0x00)
TREE_COLOR_HIGH = (0x51, 0xff, 0x00)
TERRAIN_DIRECTORY = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..',
                                 'frontend', 'src', 'assets', 'terrain')
KINDS = ['edge', 'middle']
NUMBER = r'(-?\d+(?:\.\d+)?)'


def main():
    random.seed(SEED)
    for kind in KINDS:
        temperate_directory = os.path.join(TERRAIN_DIRECTORY, 'temperate', 'elevations', 'forested', kind)
        tropical_directory = os.path.join(TERRAIN_DIRECTORY, 'tropical', 'elevations', 'forested', kind)
        files = {}
        for file_name in sorted(os.listdir(temperate_directory)):
            with open(os.path.join(temperate_directory, file_name)) as source:
                files[file_name] = source.read().splitlines()
        for file_name, lines in files.items():
            variant_rocks = [rock_geometry(*parse(line)[:3], ROCK_SIDES) for other_name, other_lines in files.items() if other_name[1:] == file_name[1:]
                             for line in other_lines if line.startswith('pri5 ')]
            with open(os.path.join(tropical_directory, file_name), 'w') as output:
                output.write('\n'.join(tropical(lines, variant_rocks)) + '\n')
            print(f'{kind}/{file_name}: {len(lines)} lines')


def tropical(lines, rocks_geometry):
    return [rock_line(parse(line)) if line.startswith('pri5 ')
            else tree_line(parse(line), rocks_geometry) if line.startswith('sph ')
            else line
            for line in lines]


def parse(line):
    scale = [int(value) for value in re.search(r's\((-?\d+),(-?\d+),(-?\d+)\)', line).groups()]
    position = [float(value) for value in re.search(rf't\({NUMBER},{NUMBER},{NUMBER}\)', line).groups()]
    rotation_match = re.search(r'r\((-?\d+),(-?\d+),(-?\d+)\)', line)
    rotation = [int(value) for value in rotation_match.groups()] if rotation_match else [0, 0, 0]
    color = re.search(r'c\(#([0-9a-fA-F]{6})\)', line).group(1)
    return scale, position, rotation, color


def rock_line(rock):
    scale, position, rotation, color = rock
    darker = ''.join('%02x' % round(channel * ROCK_DARKENING) for channel in bytes.fromhex(color))
    return (f"pri6 s({scale[0]},{scale[1]},{scale[2]}) t({number(position[0])},{number(position[1])},"
            f"{number(position[2])}) r({rotation[0]},{rotation[1]},{rotation[2]}) c(#{darker})")


def tree_line(tree, rocks_geometry):
    scale, position, rotation, color = tree
    width, height = round(scale[0] * TREE_GROWTH), round(scale[2] * TREE_GROWTH)
    x, y, z = position
    if z >= ROOF_TREE_HEIGHT:
        z = roof_at(rocks_geometry, x, y)
    tree_color = blend(TREE_COLOR_LOW, TREE_COLOR_HIGH, random.random())
    return f"sph s({width},{width},{height}) t({number(x)},{number(y)},{number(z)}) c(#{tree_color})"


def roof_at(rocks_geometry, x, y):
    # Height of the highest roof straight under (x, y): a roof whose face covers it, else the plane of a roof whose
    # rock's outline covers it (a wide crown can stand over the roof's edge); 0 when (x, y) is over no rock at all.
    roofs = ([roof_height(top, x, y) for top, bottom, rock_hull in rocks_geometry if inside(top, x, y)]
             or [roof_height(top, x, y) for top, bottom, rock_hull in rocks_geometry if inside(rock_hull, x, y)])
    return max(roofs, default=0)


def number(value):
    return f'{value:.3f}'.rstrip('0').rstrip('.') if value != int(value) else str(int(value))


if __name__ == '__main__':
    main()
