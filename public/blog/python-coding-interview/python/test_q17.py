"""Maximum subarray sum — Kadane's algorithm."""

import unittest


def maximum_subarray(numbers):
    if not numbers:
        raise ValueError("Empty input")

    current_sum = numbers[0]
    maximum_sum = numbers[0]

    for number in numbers[1:]:

        current_sum = max(
            number,
            current_sum + number
        )

        maximum_sum = max(
            maximum_sum,
            current_sum
        )

    return maximum_sum


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(maximum_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]) == 6)

    def test_case_2(self):
        self.assertTrue(maximum_subarray([-8, -2, -5]) == -2)


if __name__ == "__main__":
    unittest.main()
