"""Find the maximum sum of a subarray of size K."""

import unittest


def maximum_window_sum(numbers, k):
    if k <= 0 or k > len(numbers):
        raise ValueError("Invalid window size")

    window_sum = sum(numbers[:k])
    maximum_sum = window_sum

    for i in range(k, len(numbers)):

        window_sum += numbers[i]
        window_sum -= numbers[i - k]

        maximum_sum = max(maximum_sum, window_sum)

    return maximum_sum


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(maximum_window_sum([2, 1, 5, 1, 3, 2], 3) == 9)

    def test_case_2(self):
        self.assertTrue(maximum_window_sum([-5, -2, -3], 2) == -5)


if __name__ == "__main__":
    unittest.main()
