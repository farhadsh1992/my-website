"""Analyze islands in a grid."""

import unittest


def analyze_islands(grid):
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    for row in grid:
        if len(row) != cols:
            raise ValueError("Expected a rectangular grid")
        for value in row:
            if value not in (0, 1):
                raise ValueError("Expected binary cells")
    seen, islands = set(), []
    directions = ((-1, 0), (1, 0), (0, -1), (0, 1))
    for row in range(rows):
        for col in range(cols):
            if not grid[row][col] or (row, col) in seen:
                continue
            stack = [(row, col)]
            seen.add((row, col))
            area, perimeter = 0, 0
            top = bottom = row
            left = right = col
            while stack:
                r, c = stack.pop()
                area += 1
                top, bottom = min(top, r), max(bottom, r)
                left, right = min(left, c), max(right, c)
                for dr, dc in directions:
                    nr, nc = r + dr, c + dc
                    inside = 0 <= nr < rows and 0 <= nc < cols
                    if not inside or not grid[nr][nc]:
                        perimeter += 1
                    elif (nr, nc) not in seen:
                        seen.add((nr, nc))
                        stack.append((nr, nc))
            islands.append(dict(area=area, perimeter=perimeter, box=(top, left, bottom, right)))
    for island in islands:
        top, left, bottom, right = island["box"]
        island["border"] = top == 0 or left == 0 or bottom == rows - 1 or right == cols - 1
    histogram = {}
    for island in islands:
        area = island["area"]
        histogram[area] = histogram.get(area, 0) + 1
    total_land = 0
    for area, count in histogram.items():
        total_land += area * count
    largest = 0
    for island in islands:
        largest = max(largest, island["area"])
    return dict(islands=islands, total_land=total_land, largest=largest, by_area=histogram)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(analyze_islands([[1, 1, 0], [1, 0, 1]]) == dict(islands=[dict(area=3, perimeter=8, box=(0, 0, 1, 1), border=True), dict(area=1, perimeter=4, box=(1, 2, 1, 2), border=True)], total_land=4, largest=3, by_area={3: 1, 1: 1}))

    def test_case_2(self):
        self.assertTrue(analyze_islands([[0, 0, 0], [0, 1, 0], [0, 0, 0]])["islands"][0]["border"] is False)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            analyze_islands([[1], []])


if __name__ == "__main__":
    unittest.main()
