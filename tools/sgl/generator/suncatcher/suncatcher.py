"""Writes SunCatcher variants 1-9 (<n>.sgl and <n>.construction.sgl); the hand-made 0 is left alone.

Each variant is 0's layout made afresh: the hexagonal tiling of 49 panels filling the floor from
the central one, 12 of them removed (3 per floor edge, a removal sometimes reaching 1-2 panels
further in, never next to the central panel), the antenna building on a random remaining panel
(not the central one) and 10 bushes spread over the free floor. The construction is 0's:
scaffolding around the building, the building rising in 200 ms, then the panels rising one by
one in random order, 25 ms apart, 100 ms each. Seeded by the variant number.
"""
import math
import os
import random

BUILDING_FOLDER = os.path.join(os.path.dirname(__file__), "../../../../frontend/src/assets/buildings/SunCatcher")

PANEL_SIZE = 14.4
BASE_SIZE = 14.978
GAP = 0.5
STEP = PANEL_SIZE * math.cos(math.radians(30)) + GAP
FLOOR_REACH = 50
REMOVED_PER_EDGE = 3
EDGES = "nesw"
BUSHES = [((3, 3, 4), -0.775), ((4, 4, 5), -0.7), ((3, 3, 4), -0.775), ((5, 5, 6), -0.625), ((3, 3, 4), -0.775),
          ((4, 4, 5), -0.7), ((3, 3, 4), -0.775), ((3, 3, 4), -0.775), ((4, 4, 5), -0.7), ((3, 3, 4), -0.775)]
SCAFFOLDING_OFFSET = 4.3
PANEL_SINK = 0.95
BUILDING_SINK = 3.2
BUILDING_RISE = 200
PANEL_RISE = 100
PANEL_STAGGER = 25


def main():
    for variant in range(1, 10):
        random_generator = random.Random(variant)
        panels = tiling()
        remaining = remove_edge_panels(panels, random_generator)
        building = random_generator.choice(remaining[1:])
        bushes = place_bushes(remaining, random_generator)
        write(f"{variant}.sgl", finished_lines(remaining, building, bushes))
        write(f"{variant}.construction.sgl", construction_lines(remaining, building, random_generator))


def tiling():
    side_directions = [math.radians(-15), math.radians(45)]
    panels = []
    for first in range(-10, 11):
        for second in range(-10, 11):
            x = STEP * (first * math.cos(side_directions[0]) + second * math.cos(side_directions[1]))
            y = STEP * (first * math.sin(side_directions[0]) + second * math.sin(side_directions[1]))
            if panel_inside_floor(x, y):
                panels.append((round(x, 3), round(y, 3)))
    return sorted(panels, key=lambda panel: math.hypot(*panel))


def panel_inside_floor(x, y):
    radius = PANEL_SIZE / 2
    return all(abs(x + radius * math.cos(angle)) <= FLOOR_REACH and abs(y + radius * math.sin(angle)) <= FLOOR_REACH
               for angle in (math.radians(-45 + 60 * corner) for corner in range(6)))


def remove_edge_panels(panels, random_generator):
    boundary = [panel for panel in panels if len(neighbours(panel, panels)) < 6]
    removed = []
    for edge in EDGES:
        budget = REMOVED_PER_EDGE
        while budget > 0:
            candidates = [panel for panel in boundary if nearest_edge(panel) == edge and panel not in removed]
            current = random_generator.choice(candidates)
            removed.append(current)
            budget -= 1
            extra = 0
            while budget > 0 and extra < 2 and random_generator.random() < 0.4:
                inward = [panel for panel in neighbours(current, panels)
                          if panel not in removed and math.hypot(*panel) > STEP + 1
                          and edge_distance(panel, edge) > edge_distance(current, edge) + 1]
                if not inward:
                    break
                current = random_generator.choice(inward)
                removed.append(current)
                budget -= 1
                extra += 1
    return [panel for panel in panels if panel not in removed]


def neighbours(panel, panels):
    return [other for other in panels if other != panel and abs(math.dist(panel, other) - STEP) < 0.1]


def nearest_edge(panel):
    return min(EDGES, key=lambda edge: edge_distance(panel, edge))


def edge_distance(panel, edge):
    x, y = panel
    return {"e": FLOOR_REACH - x, "w": FLOOR_REACH + x, "n": FLOOR_REACH - y, "s": FLOOR_REACH + y}[edge]


def place_bushes(panels, random_generator):
    bushes = []
    for size, height in BUSHES:
        radius = size[0] / 2
        best = None
        for attempt in range(400):
            x, y = random_generator.uniform(-48, 48), random_generator.uniform(-48, 48)
            if abs(x) > FLOOR_REACH - radius - 0.5 or abs(y) > FLOOR_REACH - radius - 0.5:
                continue
            if min(outside_base(x, y, panel) for panel in panels) < radius + 0.3:
                continue
            room = min([math.dist((x, y), (bush_x, bush_y)) for bush_x, bush_y, _, _ in bushes] or [math.inf])
            if best is None or room > best[0]:
                best = (room, x, y)
        bushes.append((round(best[1], 1), round(best[2], 1), size, height))
    return bushes


def outside_base(x, y, panel):
    apothem = BASE_SIZE / 2 * math.cos(math.radians(30))
    return max((x - panel[0]) * math.cos(math.radians(-15 + 60 * side)) + (y - panel[1]) * math.sin(math.radians(-15 + 60 * side))
               for side in range(6)) - apothem


def finished_lines(panels, building, bushes):
    lines = []
    for panel in panels:
        lines.append(base_line(panel, 0))
        if panel == building:
            lines.extend(building_lines(panel))
        else:
            lines.append(panel_line(panel, 0.3))
    lines.append("")
    for x, y, size, height in bushes:
        lines.append(f"sph s({size[0]},{size[1]},{size[2]}) t({number(x)},{number(y)},{height}) c(#158f3a)")
    return lines


def base_line(panel, height):
    return f"pri6 s({BASE_SIZE},{BASE_SIZE},0.3) t({number(panel[0])},{number(panel[1])},{number(height)}) c(#e3d6b8)"


def building_lines(panel):
    x, y = number(panel[0]), number(panel[1])
    return [f"pri6 s(6.918,6.918,2.4) t({x},{y},0.3) c(#8a9a8c)",
            f"cyl s(0.6,0.6,12) t({x},{y},2.7) c(#ffffff)",
            f"cyl s(0.5,0.5,1.25) t({x},{y},14.7) c(#ff0000) ash(100,20,1000)"]


def panel_line(panel, height):
    return f"pri6 s({PANEL_SIZE},{PANEL_SIZE},0.15) t({number(panel[0])},{number(panel[1])},{number(height)}) sh(100) c(#000000)"


def construction_lines(panels, building, random_generator):
    x, y = building
    bar_length = round(2 * (SCAFFOLDING_OFFSET + 0.707) / 0.707, 2)
    lines = [f"pri4 s(2,{bar_length},2) t({number(x)},{number(y)},3.65) c(#b64d07)",
             f"pri4 s({bar_length},2,2) t({number(x)},{number(y)},3.65) c(#b64d07)"]
    for offset_x, offset_y in ((-SCAFFOLDING_OFFSET, 0), (SCAFFOLDING_OFFSET, 0), (0, SCAFFOLDING_OFFSET), (0, -SCAFFOLDING_OFFSET)):
        lines.append(f"pri4 s(2,2,6) t({number(x + offset_x)},{number(y + offset_y)},-1) c(#b64d07)")
    lines.append("")
    rise = f" at(0,0,{BUILDING_SINK},{BUILDING_RISE},10000,0)"
    lines.append(base_line(building, -BUILDING_SINK) + rise)
    lines.append(f"pri6 s(6.918,6.918,2.4) t({number(x)},{number(y)},{number(0.3 - BUILDING_SINK)}) c(#8a9a8c)" + rise)
    lines.append("")
    order = [panel for panel in panels if panel != building]
    random_generator.shuffle(order)
    for index, panel in enumerate(order):
        rise = f" at(0,0,{PANEL_SINK},{PANEL_RISE},10000,{BUILDING_RISE + PANEL_STAGGER * index})"
        lines.append(base_line(panel, -PANEL_SINK) + rise)
        lines.append(panel_line(panel, 0.3 - PANEL_SINK) + rise)
        lines.append("")
    return lines


def number(value):
    value = round(value, 3)
    return str(int(value)) if value == int(value) else str(value)


def write(name, lines):
    with open(os.path.join(BUILDING_FOLDER, name), "w") as file:
        file.write("\n".join(lines).rstrip("\n") + "\n")


if __name__ == "__main__":
    main()
