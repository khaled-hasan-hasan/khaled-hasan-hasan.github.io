"""Second calculation of the shop figures, written separately from the SQL.

Reads the original CSV and never touches the database:
    python check.py online-retail-dataset.csv
"""
import json
import sys

import pandas as pd

d = pd.read_csv(sys.argv[1], dtype={"InvoiceNo": str, "StockCode": str, "CustomerID": str})
d["when"] = pd.to_datetime(d.InvoiceDate, format="%m/%d/%Y %H:%M")
d["value"] = d.Quantity * d.UnitPrice

repeated = d.duplicated(["InvoiceNo", "StockCode", "Description", "Quantity",
                         "InvoiceDate", "UnitPrice", "CustomerID", "Country"])
code = d.StockCode.str.upper()
product = code.str[:5].str.fullmatch(r"\d{5}") | code.str.startswith(("DCGS", "GIFT", "PADS"))
p = d[product & ~repeated]
kept = d.where(~repeated)
sold = p[p.value > 0]
known = sold[sold.CustomerID.notna()]

in_month = lambda x, m: x[x.when.dt.strftime("%Y-%m") == m].value.sum()
spend = p[p.CustomerID.notna()].groupby("CustomerID").value.sum().sort_values(ascending=False)
orders = known.groupby("CustomerID").InvoiceNo.nunique()
at = lambda invoice: d[d.InvoiceNo == invoice].when.min()

print(json.dumps({
    "r-rows": len(d),
    "r-raw": d.value.sum(),
    "r-net": p.value.sum(),
    "r-gappct": abs(d.value.sum() / p.value.sum() - 1),
    "r-june": in_month(p, "2011-06") - in_month(d, "2011-06"),
    "r-nov": in_month(d, "2011-11") - in_month(p, "2011-11"),
    "r-birds": p[p.InvoiceNo == "581483"].value.sum(),
    "r-minutes": (at("C581484") - at("581483")).total_seconds() / 60,
    "r-orders": sold.InvoiceNo.nunique(),
    "r-cancel": -p[p.value < 0].value.sum() / sold.value.sum(),
    "r-top10": spend.head(round(len(spend) * 0.1)).sum() / spend.sum(),
    "r-buyers": known.CustomerID.nunique(),
    "r-repeat": int((orders > 1).sum()),
    "r-repeatpct": (orders > 1).mean(),
    "r-nocust": p[p.CustomerID.isna()].value.sum() / p.value.sum(),
    "r-dupval": d[repeated].value.sum(),
    "r-post": kept[code.isin(["POST", "DOT", "C2"])].value.sum(),
    "r-amazon": kept[code == "AMAZONFEE"].value.sum(),
    "r-other": kept[~product & ~code.isin(["POST", "DOT", "C2", "AMAZONFEE"])].value.sum(),
    "r-duprows": int(repeated.sum()),
}, default=float, indent=1))
