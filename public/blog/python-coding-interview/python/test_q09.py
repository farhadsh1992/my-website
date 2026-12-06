"""Check whether two strings are anagrams."""

import unittest


def are_anagrams(first, second):
    if len(first) != len(second):
        return False

    counts = {}

    for character in first:
        counts[character] = counts.get(character, 0) + 1

    for character in second:
        if counts.get(character, 0) == 0:
            return False

        counts[character] -= 1

    return True


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(are_anagrams("listen", "silent"))

    def test_case_2(self):
        self.assertTrue(not are_anagrams("abb", "aab"))


if __name__ == "__main__":
    unittest.main()
