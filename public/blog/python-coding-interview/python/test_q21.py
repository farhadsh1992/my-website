"""Audit a course catalog."""

import unittest


from heapq import heappop, heappush


def audit_courses(courses, pairs):
    prerequisites = {}
    dependents = {}
    for course in courses:
        if course in prerequisites:
            raise ValueError("Duplicate course")
        prerequisites[course] = set()
        dependents[course] = set()
    for course, prerequisite in pairs:
        if course not in prerequisites or prerequisite not in prerequisites:
            raise ValueError("Unknown course")
        prerequisites[course].add(prerequisite)
        dependents[prerequisite].add(course)
    remaining = {}
    for course in courses:
        remaining[course] = len(prerequisites[course])
    ready, roots, terminal = [], [], []
    for course in sorted(courses):
        if not remaining[course]:
            roots.append(course)
            heappush(ready, course)
    for course in sorted(courses):
        if not dependents[course]:
            terminal.append(course)
    pending_depth = {}
    for course in courses:
        pending_depth[course] = 0
    order, depth = [], {}
    while ready:
        course = heappop(ready)
        order.append(course)
        depth[course] = pending_depth[course]
        for next_course in dependents[course]:
            remaining[next_course] -= 1
            pending_depth[next_course] = max(pending_depth[next_course], depth[course] + 1)
            if not remaining[next_course]:
                heappush(ready, next_course)
    blocked = []
    for course in sorted(courses):
        if remaining[course]:
            blocked.append(course)
    prerequisite_counts = {}
    for course in sorted(courses):
        prerequisite_counts[course] = len(prerequisites[course])
    return dict(order=order, roots=roots, terminal=terminal, depth=depth,
                blocked=blocked, prerequisite_counts=prerequisite_counts)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(audit_courses(["B", "A"], [("B", "A"), ("B", "A")]) == dict(order=["A", "B"], roots=["A"], terminal=["B"], depth={"A": 0, "B": 1}, blocked=[], prerequisite_counts={"A": 0, "B": 1}))

    def test_case_2(self):
        self.assertTrue(audit_courses(["A", "B", "C"], [("A", "B"), ("B", "A"), ("C", "B")])["blocked"] == ["A", "B", "C"])

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            audit_courses(["A"], [("A", "B")])


if __name__ == "__main__":
    unittest.main()
