"""Rotate a matrix by 90 degrees."""

import unittest


def rotate_matrix(matrix):
    size = len(matrix)
    if any(len(row) != size for row in matrix):
        raise ValueError("Expected a square matrix")
    for row in range(size):
        for col in range(row + 1, size):
            matrix[row][col], matrix[col][row] = matrix[col][row], matrix[row][col]
    for row in matrix:
        row.reverse()
    return matrix


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(rotate_matrix([[1, 2], [3, 4]]) == [[3, 1], [4, 2]])

    def test_case_2(self):
        self.assertTrue(rotate_matrix([]) == [])

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            rotate_matrix([[1, 2]])


if __name__ == "__main__":
    unittest.main()
