"""Validate parentheses using a stack."""

import unittest


def valid_parentheses(text):
    stack = []

    matching = {
        ")": "(",
        "]": "[",
        "}": "{"
    }

    for character in text:

        if character in "([{":
            stack.append(character)

        elif character in matching:
            if not stack:
                return False

            if stack.pop() != matching[character]:
                return False

        else:
            return False

    return len(stack) == 0


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(valid_parentheses("{[()]}") and not valid_parentheses("([)]"))

    def test_case_2(self):
        self.assertTrue(valid_parentheses("") and not valid_parentheses("("))


if __name__ == "__main__":
    unittest.main()
