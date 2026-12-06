"""Implement binary search."""

import unittest


def binary_search(numbers, target):
    left = 0
    right = len(numbers) - 1

    while left <= right:
        middle = left + (right - left) // 2

        if numbers[middle] == target:
            return middle

        elif numbers[middle] < target:
            left = middle + 1

        else:
            right = middle - 1

    return -1


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(binary_search([1, 3, 5, 7, 9, 11, 13], 11) == 5)

    def test_case_2(self):
        self.assertTrue(binary_search([], 11) == -1)


if __name__ == "__main__":
    unittest.main()
