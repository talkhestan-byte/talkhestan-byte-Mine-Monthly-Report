import unittest
from pathlib import Path
import sys
from types import SimpleNamespace
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main

class AnalyticsApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        main.require = lambda request, manager=False: {"id": 1, "role": "manager"}

    def setUp(self):
        c = main.conn()
        c.execute("DELETE FROM daily")
        c.execute("DELETE FROM deliveries")
        c.commit()
        c.close()

    def tearDown(self):
        c = main.conn()
        c.execute("DELETE FROM daily")
        c.execute("DELETE FROM deliveries")
        c.commit()
        c.close()

    def request(self):
        return SimpleNamespace(cookies={})

    def test_daily_month_returns_all_days_and_keeps_missing_values_null(self):
        c = main.conn()
        c.execute("""INSERT INTO daily(day,kind,truck_count,truck_weight,bucket_count,bucket_weight,production,electricity)
                     VALUES(?,?,?,?,?,?,?,?)""",
                  (main.jdate("1405-01-01"), "work", 2, 20, 3, 2, 42, 18))
        c.execute("INSERT INTO deliveries(day,kind,quantity) VALUES(?,?,?)",
                  (main.jdate("1405-01-01"), "diesel", 1.5))
        c.commit()
        c.close()

        result = main.analytics(self.request(), mode="daily", month="1405-01")
        self.assertEqual(len(result["points"]), 31)
        self.assertEqual(result["points"][0]["incoming"], 46)
        self.assertEqual(result["points"][0]["production"], 42)
        self.assertEqual(result["points"][0]["diesel"], 1.5)
        self.assertIsNone(result["points"][1]["production"])
        self.assertIsNone(result["points"][1]["water"])

    def test_custom_range_includes_both_endpoints(self):
        result = main.analytics(self.request(), mode="range",
                                start_date="1405-01-03", end_date="1405-01-05")
        self.assertEqual(len(result["points"]), 3)
        self.assertEqual(result["points"][0]["label"], "1405/01/03")
        self.assertEqual(result["points"][-1]["label"], "1405/01/05")

    def test_custom_range_rejects_reversed_dates(self):
        with self.assertRaises(Exception):
            main.analytics(self.request(), mode="range",
                           start_date="1405-01-10", end_date="1405-01-01")

if __name__ == "__main__":
    unittest.main()
