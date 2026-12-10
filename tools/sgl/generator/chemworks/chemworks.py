"""Writes ChemWorks variants 1-9 (<n>.sgl) from the hand-made 0.sgl, which is left alone.

0.sgl is cut into units that move as a whole, keeping their line order, so every variant has the
same lines in the same places and only their t() positions change:
- tank 1 (with the dark pipe into its column), tank 2 (with its dark pipe), the frame tower (with
  its U pipes, the twin cone vessels and the dark vessel piped into it), the big chimney (with the
  domed tank piped into it), and each of the two horizontal tanks are placed at random on the
  central slab, their bounding boxes (scaffolding of the construction included) at least
  UNIT_GAP apart and within SLAB_REACH of the centre, biggest first (a layout that gets stuck is
  started again);
- the 6 auxiliary tanks are dealt at random to 6 of the 12 floor squares around the central slab.
Positions snap to a 0.5 grid. Seeded by the variant number; rerunning reproduces the files.
Rerun chemworks_constructions.py afterwards.
"""
import os
import random
import re

BUILDING_DIRECTORY = os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/buildings/ChemWorks')
VARIANTS = range(1, 10)
SLAB_REACH = 21.3
UNIT_GAP = 0.5
GRID = 0.5
PLACEMENT_ATTEMPTS = 4000
LAYOUT_ATTEMPTS = 200

# line ranges of 0.sgl (inclusive), the unit's anchor in 0.sgl and its bounding box around the anchor
CENTRAL_UNITS = [
    {'name': 'tank 1', 'lines': [(4, 52)], 'anchor': (-15, 11.5), 'box': (-4.6, 4.6, -4.6, 6.97)},
    {'name': 'tank 2', 'lines': [(54, 100)], 'anchor': (-5, 11.5), 'box': (-4.67, 4.86, -4.67, 5.75)},
    {'name': 'tower', 'lines': [(102, 235)], 'anchor': (12, 9), 'box': (-8.4, 8.1, -11.1, 10.2)},
    {'name': 'chimney', 'lines': [(237, 243), (267, 306)], 'anchor': (15, -15), 'box': (-15.65, 6.2, -6.2, 6.2)},
    {'name': 'south horizontal tank', 'lines': [(245, 254)], 'anchor': (-10.5, -14), 'box': (-8, 8, -5.13, 5.13)},
    {'name': 'north horizontal tank', 'lines': [(256, 265)], 'anchor': (-10.5, -2), 'box': (-8, 8, -5.13, 5.13)},
]
AUXILIARY_UNITS = [
    {'lines': [(first, first + 8)], 'anchor': anchor}
    for first, anchor in [(308, (-37.5, 12.5)), (318, (-37.5, 37.5)), (328, (-12.5, -37.5)),
                          (338, (-12.5, 37.5)), (348, (12.5, 37.5)), (358, (37.5, -37.5))]
]
SQUARE_CENTRES = [-37.5, -12.5, 12.5, 37.5]
AUXILIARY_SQUARES = [(x, y) for x in SQUARE_CENTRES for y in SQUARE_CENTRES if max(abs(x), abs(y)) == 37.5]


def main():
    with open(os.path.join(BUILDING_DIRECTORY, '0.sgl')) as file:
        template = file.read().split('\n')
    for variant in VARIANTS:
        generator = random.Random(variant)
        positions = central_positions(generator)
        squares = generator.sample(AUXILIARY_SQUARES, len(AUXILIARY_UNITS))
        lines = list(template)
        for unit, position in zip(CENTRAL_UNITS, positions):
            move_unit(lines, unit, position)
        for unit, square in zip(AUXILIARY_UNITS, squares):
            move_unit(lines, unit, square)
        with open(os.path.join(BUILDING_DIRECTORY, f'{variant}.sgl'), 'w') as file:
            file.write('\n'.join(lines))


def central_positions(generator):
    for _ in range(LAYOUT_ATTEMPTS):
        positions = try_layout(generator)
        if positions:
            return positions
    raise RuntimeError('no layout found')


def try_layout(generator):
    # the biggest units go first, while there is still room for them
    placed_boxes = []
    positions = {}
    for unit in sorted(CENTRAL_UNITS, key=box_area, reverse=True):
        position = place_unit(unit, placed_boxes, generator)
        if position is None:
            return None
        positions[unit['name']] = position
        placed_boxes.append(absolute_box(unit, position))
    return [positions[unit['name']] for unit in CENTRAL_UNITS]


def box_area(unit):
    left, right, bottom, top = unit['box']
    return (right - left) * (top - bottom)


def place_unit(unit, placed_boxes, generator):
    left, right, bottom, top = unit['box']
    for _ in range(PLACEMENT_ATTEMPTS):
        x = snapped(generator.uniform(-SLAB_REACH - left, SLAB_REACH - right))
        y = snapped(generator.uniform(-SLAB_REACH - bottom, SLAB_REACH - top))
        box = absolute_box(unit, (x, y))
        if is_inside_slab(box) and not any(boxes_overlap(box, placed_box) for placed_box in placed_boxes):
            return x, y
    return None


def snapped(value):
    return round(value / GRID) * GRID


def absolute_box(unit, position):
    left, right, bottom, top = unit['box']
    return position[0] + left, position[0] + right, position[1] + bottom, position[1] + top


def is_inside_slab(box):
    left, right, bottom, top = box
    return left >= -SLAB_REACH and right <= SLAB_REACH and bottom >= -SLAB_REACH and top <= SLAB_REACH


def boxes_overlap(first, second):
    return not (first[1] + UNIT_GAP <= second[0] or second[1] + UNIT_GAP <= first[0]
                or first[3] + UNIT_GAP <= second[2] or second[3] + UNIT_GAP <= first[2])


def move_unit(lines, unit, position):
    shift_x = position[0] - unit['anchor'][0]
    shift_y = position[1] - unit['anchor'][1]
    for first, last in unit['lines']:
        for index in range(first - 1, last):
            lines[index] = shifted_line(lines[index], shift_x, shift_y)


def shifted_line(line, shift_x, shift_y):
    def shift(match):
        return f't({number(float(match.group(1)) + shift_x)},{number(float(match.group(2)) + shift_y)},{match.group(3)})'
    return re.sub(r'\bt\(([-\d.]+),([-\d.]+),([-\d.]+)\)', shift, line, count=1)


def number(value):
    text = f'{value:.4f}'.rstrip('0').rstrip('.')
    return '0' if text == '-0' else text


if __name__ == '__main__':
    main()
