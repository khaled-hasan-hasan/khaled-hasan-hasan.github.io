"""Turns the two sheets of online_retail_II.xlsx into two CSV files that SQL Server can load.

    pip install python-calamine
    python 00_sheets.py online_retail_II.xlsx
"""
import csv
import sys

from python_calamine import CalamineWorkbook

book = CalamineWorkbook.from_path(sys.argv[1])
folder = sys.argv[2] if len(sys.argv) > 2 else "."
for sheet in book.sheet_names:                       # Year 2009-2010, Year 2010-2011
    rows = book.get_sheet_by_name(sheet).to_python()
    with open(f"{folder}/{sheet.lower().replace(' ', '-')}.csv", "w", newline="", encoding="utf-8") as f:
        out = csv.writer(f, lineterminator="\n")
        for i, row in enumerate(rows):
            if i:
                row[4] = row[4].strftime("%Y-%m-%d %H:%M:%S")
                row = [int(v) if isinstance(v, float) and v.is_integer() else v for v in row]
            out.writerow(row)
    print(sheet, len(rows) - 1, "rows")
