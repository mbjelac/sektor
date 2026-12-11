# Writes RoboFab's construction, 0.construction.sgl next to its 0.sgl: the floor slab from the start, no cubes, nothing
# moving or flashing, and the robots with their rows of boxes showing up one after another.
#
# The 20 small robots are dealt at random into GROUPS groups of 2; group g (1 to GROUPS) shows up GROUP_DELAY·g ms
# after the construction starts, each robot together with the row of boxes it runs on. The 4 big robots show up one by
# one, BIG_DELAY ms apart, in the order 0.sgl lists them. Everything shows by 2000 ms → duration=2200.
#
# Fixed seed, so rerunning rewrites the same file. Rerun it after any edit of 0.sgl.
#
# Run from anywhere:
#   python3 tools/sgl/generator/robofab/robofab_constructions.py
import pathlib
import random
import re

ROBOFAB_FOLDER = pathlib.Path(__file__).resolve().parents[4] / 'frontend/src/assets/buildings/RoboFab'
BOX = re.compile(r'^pri4 .* h\(60\)')
CUBE = re.compile(r'r\(\d+,-35\.264,45\)')
SMALL_ROBOT = 'c(#f5b800)'
BIG_ROBOT = 'c(#b34d4d)'
LAMP_SPHERE = re.compile(r'^sph ')
ANIMATION = re.compile(r' (at|ash)\([^)]*\)')
BOXES_PER_ROW = 7
GROUPS = 10
GROUP_DELAY = 200
BIG_DELAY = 500
SHOWN = 10000


def main():
    random.seed(17)
    building = (ROBOFAB_FOLDER / '0.sgl').read_text()
    (ROBOFAB_FOLDER / '0.construction.sgl').write_text(construction(building))


def construction(building):
    slab, rows, small_robots, big_robots = parts(building)
    assert len(rows) == len(small_robots) == 20 and len(big_robots) == 4, (len(rows), len(small_robots), len(big_robots))
    order = list(range(len(small_robots)))
    random.shuffle(order)
    result = slab + ['']
    shown_rows = []
    for position, robot_index in enumerate(order):
        start = GROUP_DELAY * (position % GROUPS + 1)
        shown_rows.append((robot_index, start))
    for robot_index, start in sorted(shown_rows):
        result += [shown(line, start) for line in rows[robot_index]] + ['']
    for robot_index, start in sorted(shown_rows):
        result += [shown(line, start) for line in small_robots[robot_index]] + ['']
    for index, robot in enumerate(big_robots):
        result += [shown(line, BIG_DELAY * (index + 1)) for line in robot] + ['']
    return '\n'.join(result).rstrip() + '\n'


def parts(building):
    slab, boxes, small_robots, big_robots = [], [], [], []
    for line in building.split('\n'):
        if not line.strip() or CUBE.search(line):
            continue
        line = ANIMATION.sub('', line)
        if BOX.match(line):
            boxes.append(line)
        elif SMALL_ROBOT in line:
            add_robot_piece(small_robots, line)
        elif BIG_ROBOT in line:
            add_robot_piece(big_robots, line)
        elif small_robots or big_robots:
            # lamp disc and sphere: they belong to the robot just above them
            (big_robots or small_robots)[-1].append(line)
        else:
            slab.append(line)
    rows = [boxes[start:start + BOXES_PER_ROW] for start in range(0, len(boxes), BOXES_PER_ROW)]
    return slab, rows, small_robots, big_robots


def add_robot_piece(robots, line):
    if not robots or LAMP_SPHERE.match(robots[-1][-1]):
        robots.append([])
    robots[-1].append(line)


def shown(line, start):
    return f'{line} ashow({start},{SHOWN})'


if __name__ == '__main__':
    main()
