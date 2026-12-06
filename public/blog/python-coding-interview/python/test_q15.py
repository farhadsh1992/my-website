"""Longest substring without repeating characters."""

import unittest


def longest_unique_substring(text):
    seen = set()

    left = 0
    maximum_length = 0

    for right in range(len(text)):

        while text[right] in seen:
            seen.remove(text[left])
            left += 1

        seen.add(text[right])

        current_length = right - left + 1

        maximum_length = max(
            maximum_length,
            current_length
        )

    return maximum_length


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(longest_unique_substring("abcabcbb") == 3)

    def test_case_2(self):
        self.assertTrue(longest_unique_substring("") == 0)


if __name__ == "__main__":
    unittest.main()
