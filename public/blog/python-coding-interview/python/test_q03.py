"""Check whether a number is prime."""

import unittest


from math import isqrt


def is_prime(number):
    if number < 2:
        return False

    for i in range(2, isqrt(number) + 1):
        if number % i == 0:
            return False

    return True


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(is_prime(17) and not is_prime(21))

    def test_case_2(self):
        self.assertTrue(not is_prime(1) and not is_prime(49))


if __name__ == "__main__":
    unittest.main()
