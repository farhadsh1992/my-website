"""Shortest path in an unweighted graph."""

import unittest


from collections import deque


def shortest_path(graph, start, goal):
    parent = {start: start}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        if node == goal:
            path = [node]
            while node != start:
                node = parent[node]
                path.append(node)
            return path[::-1]
        for neighbor in graph.get(node, ()):
            if neighbor not in parent:
                parent[neighbor] = node
                queue.append(neighbor)
    return []


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(shortest_path({"A": ["B", "C"], "B": ["A"], "C": ["D"]}, "A", "D") == ["A", "C", "D"])

    def test_case_2(self):
        self.assertTrue(shortest_path({}, "A", "B") == [] and shortest_path({}, "A", "A") == ["A"])


if __name__ == "__main__":
    unittest.main()
