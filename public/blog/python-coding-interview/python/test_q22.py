"""Reconcile warehouse inventory."""

import unittest


def reconcile_inventory(opening, receipts, shipments, thresholds):
    for sku, quantity in opening.items():
        if quantity < 0:
            raise ValueError("Negative opening balance")
    for sku, quantity in thresholds.items():
        if sku not in opening or quantity < 0:
            raise ValueError("Invalid threshold")
    stock = opening.copy()
    received, shipped, shortages = {}, {}, {}
    for sku in opening:
        received[sku] = shipped[sku] = 0
    for sku, quantity in receipts:
        if sku not in stock or quantity < 0:
            raise ValueError("Invalid receipt")
        received[sku] += quantity
        stock[sku] += quantity
    for sku, quantity in shipments:
        if sku not in stock or quantity < 0:
            raise ValueError("Invalid shipment")
        filled = min(quantity, stock[sku])
        shipped[sku] += filled
        stock[sku] -= filled
        if filled < quantity:
            shortages[sku] = shortages.get(sku, 0) + quantity - filled
    reorder, dead_stock, out_of_stock = [], [], []
    for sku in sorted(thresholds):
        if stock[sku] <= thresholds[sku]:
            reorder.append(sku)
    for sku in sorted(opening):
        if opening[sku] and not received[sku] and not shipped[sku]:
            dead_stock.append(sku)
    for sku in sorted(stock):
        if not stock[sku]:
            out_of_stock.append(sku)
    total = 0
    for quantity in stock.values():
        total += quantity
    return dict(stock=stock, received=received, shipped=shipped, shortages=shortages,
                reorder=reorder, dead_stock=dead_stock, out_of_stock=out_of_stock, total=total)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(reconcile_inventory({"A": 3, "B": 1}, [("A", 2)], [("A", 6)], {"A": 1}) == dict(stock={"A": 0, "B": 1}, received={"A": 2, "B": 0}, shipped={"A": 5, "B": 0}, shortages={"A": 1}, reorder=["A"], dead_stock=["B"], out_of_stock=["A"], total=1))

    def test_case_2(self):
        self.assertTrue(reconcile_inventory({}, [], [], {})["total"] == 0)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            reconcile_inventory({"A": 0}, [], [("B", 1)], {})


if __name__ == "__main__":
    unittest.main()
