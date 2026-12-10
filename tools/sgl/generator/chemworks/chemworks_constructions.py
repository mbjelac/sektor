"""Writes <n>.construction.sgl next to every ChemWorks variant <n>.sgl (0-9), built from it.

Every variant has the lines of 0.sgl in the same places (chemworks.py only moves them), so bodies
are picked by line number and every unit is placed where its line says.

Left out: smoke and burner plumes, all thin pipes and small chimneys, the horizontal tanks (their
legs stay), the frame cross-braces, antenna and light, the see-through railing, the nozzles on the
small vertical tanks, the thick blue pipes and their bases, the auxiliary tanks' inner cylinders
and pipes.

All rises take 2 s from the start, each body growing from height 0 (as1):
- the big chimney, one hollow 80 cylinder, and the tower, one hollow 90 cylinder; the tower's
  dome, top disc and frame posts are shown at 2000;
- tanks 1 and 2: their thick section rises first, then the dome is shown, then the thin column
  rises (tank 1: 600 + 1400 ms, tank 2: 1100 + 900 ms), all hollow 90;
- every platform and ring is shown when the rising top passes it;
- the auxiliary tanks' outer cylinders.
Scaffolding as in WaterWells, standing from the start: diagonal posts around the stacks and the
chimney, posts on the axes around the auxiliary tanks. Everything is done at 2000, so every
variant fits duration=2200 in buildings.md. Rerun it after chemworks.py or any edit.
"""
import math
import os
import re

BUILDING_DIRECTORY = os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/buildings/ChemWorks')
VARIANTS = range(10)
SCAFFOLD_COLOR = '#b64d07'
SHOWN_TIME = 10000
RISE_TIME = 2000
TANK_1_THICK_RISE = 600
TANK_2_THICK_RISE = 1100
AUXILIARY_SLAB_LINES = (308, 318, 328, 338, 348, 358)


def main():
    for variant in VARIANTS:
        with open(os.path.join(BUILDING_DIRECTORY, f'{variant}.sgl')) as file:
            lines = file.read().split('\n')
        with open(os.path.join(BUILDING_DIRECTORY, f'{variant}.construction.sgl'), 'w') as file:
            file.write('\n'.join(construction_lines(lines)).rstrip('\n') + '\n')


def construction_lines(lines):
    def line_at(number):
        return lines[number - 1]

    output = [line_at(2), '']
    output += tank_lines(line_at, 5, 5.5, 59.6, TANK_1_THICK_RISE,
                         {'base': 4, 'thick': 5, 'dome': 6, 'thin': 7, 'thick_height': 16.5, 'thin_height': 37.5,
                          'thin_base': 20.55, 'rings': [(number, 0.3) for number in (43, 44, 45, 46, 47)]})
    output += tank_lines(line_at, 60, 5.6, 48.1, TANK_2_THICK_RISE,
                         {'base': 59, 'thick': 60, 'dome': 61, 'thin': 62, 'thick_height': 22.75, 'thin_height': 18.75,
                          'thin_base': 27.8, 'rings': [(97, 0.3), (98, 0.3), (99, 0.3), (100, 1)]})
    output += tower_lines(line_at)
    output += [line_at(number) for number in (213, 214, 215, 217, 218, 219, 228, 229, 230, 231, 237, 238, 239)] + ['']
    output += [line_at(number) for number in (253, 254, 264, 265)] + ['']
    output += chimney_lines(line_at)
    for slab_number in AUXILIARY_SLAB_LINES:
        output += auxiliary_tank_lines(line_at, slab_number)
    return output


def tank_lines(line_at, centre_line, post_distance, scaffold_top, thick_rise, parts):
    centre_x, centre_y = position(line_at(centre_line))
    thin_rise = RISE_TIME - thick_rise
    output = scaffold_diagonal(centre_x, centre_y, post_distance, scaffold_top)
    output += [line_at(parts['base']),
               flattened(line_at(parts['thick']), parts['thick_height'], thick_rise, 0, 90),
               shown_at(line_at(parts['dome']), thick_rise),
               flattened(line_at(parts['thin']), parts['thin_height'], thin_rise, thick_rise, 90)]
    output += platforms(line_at, parts['rings'], parts['thin_base'], parts['thin_height'], thin_rise, thick_rise)
    return output + ['']


def tower_lines(line_at):
    centre_x, centre_y = position(line_at(103))
    output = scaffold_diagonal(centre_x, centre_y, 7.4 * math.sqrt(2), 57.5)
    output += [line_at(102), flattened(resized(line_at(103), 42.5), 42.5, RISE_TIME, 0, 90)]
    output += platforms(line_at, [(105, 0.75), (157, 0.4), (158, 0.4), (159, 0.4), (160, 0.4)], 11.5, 42.5, RISE_TIME, 0)
    output += [shown_at(line_at(number), RISE_TIME) for number in (106, 108, 153, 154, 155, 156)]
    return output + ['']


def chimney_lines(line_at):
    centre_x, centre_y = position(line_at(269))
    output = scaffold_diagonal(centre_x, centre_y, 5.5 * math.sqrt(2), 73)
    output += [line_at(267), line_at(268), flattened(resized(line_at(269), 63.1), 63.1, RISE_TIME, 0, 80)]
    output += platforms(line_at, [(number, 0.3) for number in (280, 281, 282, 283, 286)], 8.4, 63.1, RISE_TIME, 0)
    return output + ['']


def auxiliary_tank_lines(line_at, slab_number):
    centre_x, centre_y = position(line_at(slab_number))
    output = scaffold_axes(centre_x, centre_y, 10.4, 14.6)
    return output + [line_at(slab_number), flattened(line_at(slab_number + 1), 11.6, RISE_TIME, 0, 92), '']


def scaffold_diagonal(centre_x, centre_y, post_distance, top):
    offset = post_distance / math.sqrt(2)
    bar_length = (2 * post_distance + 1.1) / 0.7071
    output = [f'pri4 s(2,2,{number(top + 1)}) t({number(centre_x + sign_x * offset)},{number(centre_y + sign_y * offset)},-1) c({SCAFFOLD_COLOR})'
              for sign_x in (1, -1) for sign_y in (1, -1)]
    return output + [
        f'pri4 s(2,{number(bar_length)},2) t({number(centre_x)},{number(centre_y)},{number(top - 1.35)}) r(45,0,0) c({SCAFFOLD_COLOR})',
        f'pri4 s({number(bar_length)},2,2) t({number(centre_x)},{number(centre_y)},{number(top - 1.35)}) r(45,0,0) c({SCAFFOLD_COLOR})',
    ]


def scaffold_axes(centre_x, centre_y, post_distance, top):
    bar_length = (2 * post_distance + 1.1) / 0.7071
    output = [f'pri4 s(2,2,{number(top + 1)}) t({number(centre_x + step_x * post_distance)},{number(centre_y + step_y * post_distance)},-1) c({SCAFFOLD_COLOR})'
              for step_x, step_y in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    return output + [
        f'pri4 s(2,{number(bar_length)},2) t({number(centre_x)},{number(centre_y)},{number(top - 1.35)}) c({SCAFFOLD_COLOR})',
        f'pri4 s({number(bar_length)},2,2) t({number(centre_x)},{number(centre_y)},{number(top - 1.35)}) c({SCAFFOLD_COLOR})',
    ]


def platforms(line_at, rings, base_z, height, rise_time, start):
    output = []
    for line_number, thickness in rings:
        line = line_at(line_number)
        moment = ceil_step(start + (height_of(line) + thickness - base_z) / height * rise_time)
        output.append(shown_at(line, moment))
    return output


def flattened(line, height, rise_time, start, hollow):
    # height 0 growing to its full height (as1); a body below 0.1 is drawn 0.1 high
    line = re.sub(r'\bs\(([-\d.]+),([-\d.]+),[-\d.]+\)', r's(\1,\2,0)', line)
    line = re.sub(r'\s*\bh\(\d+\)\s*', ' ', line)
    line = line.replace(' c(', f' h({hollow}) c(', 1)
    line += f' as1(0,0,{number(height)},{rise_time},{SHOWN_TIME},{start})'
    if start > 0:
        line += f' ashow({start},{SHOWN_TIME})'
    return line


def resized(line, height):
    return re.sub(r'\bs\(([-\d.]+),([-\d.]+),[-\d.]+\)', rf's(\1,\2,{number(height)})', line)


def shown_at(line, moment):
    return f'{line} ashow({moment},{SHOWN_TIME})' if moment > 0 else line


def ceil_step(milliseconds):
    return int(math.ceil(milliseconds / 20 - 1e-9) * 20)


def position(line):
    x, y = re.search(r'\bt\(([-\d.]+),([-\d.]+),', line).groups()
    return float(x), float(y)


def height_of(line):
    return float(re.search(r'\bt\([-\d.]+,[-\d.]+,([-\d.]+)\)', line).group(1))


def number(value):
    text = f'{value:.3f}'.rstrip('0').rstrip('.')
    return '0' if text == '-0' else text


if __name__ == '__main__':
    main()
