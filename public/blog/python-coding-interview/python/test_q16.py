"""Fibonacci: Recursion, memoization and iteration."""

import unittest


def fibonacci_recursive(n):
    if n < 0:
        raise ValueError("n must be non-negative")

    if n <= 1:
        return n

    return (
        fibonacci_recursive(n - 1)
        + fibonacci_recursive(n - 2)
    )


from functools import lru_cache


@lru_cache(maxsize=None)
def fibonacci_memo(n):
    if n < 0:
        raise ValueError("n must be non-negative")

    if n <= 1:
        return n

    return fibonacci_memo(n - 1) + fibonacci_memo(n - 2)


def fibonacci(n):
    if n < 0:
        raise ValueError("n must be non-negative")

    a, b = 0, 1

    for _ in range(n):
        a, b = b, a + b

    return a


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(fibonacci(10) == fibonacci_recursive(10) == fibonacci_memo(10) == 55)

    def test_case_2(self):
        self.assertTrue(fibonacci(0) == 0)


if __name__ == "__main__":
    unittest.main()
