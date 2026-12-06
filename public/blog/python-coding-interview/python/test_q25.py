"""Sweep room reservations."""

import unittest


def reservation_report(reservations):
    room_events, all_events = {}, {}
    for room, start, end in reservations:
        if start >= end:
            raise ValueError("Expected start < end")
        room_events.setdefault(room, []).extend(((start, 1), (end, -1)))
    for events in room_events.values():
        for time, delta in events:
            all_events[time] = all_events.get(time, 0) + delta
    reports = {}
    for room, events in room_events.items():
        by_time = {}
        for time, delta in events:
            by_time[time] = by_time.get(time, 0) + delta
        active = occupied = collision = peak = 0
        previous = min(by_time)
        conflicts = []
        for time in sorted(by_time):
            elapsed = time - previous
            if active:
                occupied += elapsed
            if active > 1:
                collision += elapsed
                if conflicts and conflicts[-1][1] == previous:
                    conflicts[-1] = (conflicts[-1][0], time)
                else:
                    conflicts.append((previous, time))
            active += by_time[time]
            peak = max(peak, active)
            previous = time
        reports[room] = dict(occupied=occupied, collision=collision,
                             peak=peak, conflicts=conflicts)
    active = global_peak = 0
    for time in sorted(all_events):
        active += all_events[time]
        global_peak = max(global_peak, active)
    conflicting_rooms = []
    for room in sorted(reports):
        if reports[room]["collision"]:
            conflicting_rooms.append(room)
    total_occupied = 0
    for report in reports.values():
        total_occupied += report["occupied"]
    return dict(rooms=reports, global_peak=global_peak,
                conflicting_rooms=conflicting_rooms, total_occupied=total_occupied)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(reservation_report([("A", 0, 5), ("A", 1, 3), ("A", 3, 4), ("B", 2, 3)]) == dict(rooms={"A": dict(occupied=5, collision=3, peak=2, conflicts=[(1, 4)]), "B": dict(occupied=1, collision=0, peak=1, conflicts=[])}, global_peak=3, conflicting_rooms=["A"], total_occupied=6))

    def test_case_2(self):
        self.assertTrue(reservation_report([("A", 0, 1), ("A", 1, 2)])["conflicting_rooms"] == [])

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            reservation_report([("A", 1, 1)])


if __name__ == "__main__":
    unittest.main()
