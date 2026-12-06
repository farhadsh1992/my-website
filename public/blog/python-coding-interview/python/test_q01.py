"""Find the maximum number without using max()."""

import unittest


def find_maximum(numbers):
    if not numbers:
        return None

    maximum = numbers[0]

    for number in numbers:
        if number > maximum:
            maximum = number

    return maximum


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(find_maximum([12, 5, 28, 9, 17]) == 28)

    def test_case_2(self):
        self.assertTrue(find_maximum([]) is None)


if __name__ == "__main__":
    unittest.main()
