"""Check whether a string is a palindrome."""

import unittest


def is_palindrome(text):
    left = 0
    right = len(text) - 1

    while left < right:

        if not text[left].isalnum():
            left += 1
            continue

        if not text[right].isalnum():
            right -= 1
            continue

        if text[left].lower() != text[right].lower():
            return False

        left += 1
        right -= 1

    return True


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(is_palindrome("A man, a plan, a canal: Panama"))

    def test_case_2(self):
        self.assertTrue(not is_palindrome("ab"))


if __name__ == "__main__":
    unittest.main()
