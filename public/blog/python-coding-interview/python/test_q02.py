"""Reverse a string without slicing."""

import unittest


def reverse_string(text):
    result = []

    for i in range(len(text) - 1, -1, -1):
        result.append(text[i])

    return "".join(result)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(reverse_string("python") == "nohtyp")

    def test_case_2(self):
        self.assertTrue(reverse_string("") == "")


if __name__ == "__main__":
    unittest.main()
