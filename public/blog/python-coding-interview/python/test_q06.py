"""Count the frequency of each element."""

import unittest


def count_frequency(numbers):
    frequency = {}

    for number in numbers:
        frequency[number] = frequency.get(number, 0) + 1

    return frequency


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(count_frequency([1, 2, 2, 3, 3, 3]) == {1: 1, 2: 2, 3: 3})

    def test_case_2(self):
        self.assertTrue(count_frequency([]) == {})


if __name__ == "__main__":
    unittest.main()
