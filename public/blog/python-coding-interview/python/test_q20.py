"""Minimum coins for a target."""

import unittest


def minimum_coins(coins, amount):
    if amount < 0 or any(coin <= 0 for coin in coins):
        raise ValueError("Expected a nonnegative amount and positive denominations")
    unreachable = amount + 1
    best = [0] + [unreachable] * amount
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                best[total] = min(best[total], 1 + best[total - coin])
    return best[amount] if best[amount] < unreachable else -1


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(minimum_coins([1, 3, 4], 6) == 2)

    def test_case_2(self):
        self.assertTrue(minimum_coins([2], 3) == -1 and minimum_coins([], 0) == 0)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            minimum_coins([0], 3)


if __name__ == "__main__":
    unittest.main()
