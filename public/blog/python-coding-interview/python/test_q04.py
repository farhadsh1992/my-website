"""Count vowels and consonants."""

import unittest


def count_letters(text):
    vowels = set("aeiou")

    vowel_count = 0
    consonant_count = 0

    for character in text.lower():
        if "a" <= character <= "z":
            if character in vowels:
                vowel_count += 1
            else:
                consonant_count += 1

    return {
        "vowels": vowel_count,
        "consonants": consonant_count
    }


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(count_letters("Hello World") == {"vowels": 3, "consonants": 7})

    def test_case_2(self):
        self.assertTrue(count_letters("123!") == {"vowels": 0, "consonants": 0})


if __name__ == "__main__":
    unittest.main()
