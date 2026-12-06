"""Merge two sorted arrays."""

import unittest


def merge_sorted(first, second):
    i = 0
    j = 0
    result = []

    while i < len(first) and j < len(second):

        if first[i] <= second[j]:
            result.append(first[i])
            i += 1

        else:
            result.append(second[j])
            j += 1

    while i < len(first):
        result.append(first[i])
        i += 1

    while j < len(second):
        result.append(second[j])
        j += 1

    return result


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(merge_sorted([1, 3, 5, 7], [2, 4, 6, 8]) == list(range(1, 9)))

    def test_case_2(self):
        self.assertTrue(merge_sorted([], [1, 1]) == [1, 1])


if __name__ == "__main__":
    unittest.main()
