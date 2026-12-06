"""Find the second-largest distinct number."""

import unittest


def second_largest(numbers):
    largest = None
    second = None

    for number in numbers:
        if largest is None or number > largest:
            second = largest
            largest = number

        elif number != largest:
            if second is None or number > second:
                second = number

    return second


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(second_largest([10, 5, 20, 20, 8, 15]) == 15)

    def test_case_2(self):
        self.assertTrue(second_largest([5, 5]) is None)


if __name__ == "__main__":
    unittest.main()
