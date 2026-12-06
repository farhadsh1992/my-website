"""Remove duplicates while preserving order."""

import unittest


def remove_duplicates(numbers):
    seen = set()
    result = []

    for number in numbers:
        if number not in seen:
            result.append(number)
            seen.add(number)

    return result


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(remove_duplicates([4, 2, 4, 1, 2, 5]) == [4, 2, 1, 5])

    def test_case_2(self):
        self.assertTrue(remove_duplicates([]) == [])


if __name__ == "__main__":
    unittest.main()
