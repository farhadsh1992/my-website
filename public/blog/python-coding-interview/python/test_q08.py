"""Two Sum."""

import unittest


def two_sum_brute_force(numbers, target):
    for i in range(len(numbers)):
        for j in range(i + 1, len(numbers)):
            if numbers[i] + numbers[j] == target:
                return [i, j]

    return []


def two_sum(numbers, target):
    seen = {}

    for i, number in enumerate(numbers):
        complement = target - number

        if complement in seen:
            return [seen[complement], i]

        seen[number] = i

    return []


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(two_sum([2, 7, 11, 15], 9) == [0, 1])

    def test_case_2(self):
        self.assertTrue(two_sum([3, 3], 6) == two_sum_brute_force([3, 3], 6) == [0, 1])


if __name__ == "__main__":
    unittest.main()
