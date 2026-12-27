"""Second calculation of the shop figures, written separately from the SQL.

Reads the original Excel file and never touches the database:
    pip install pandas python-calamine
    python check.py online_retail_II.xlsx
"""
import json
import sys

import pandas as pd

sheets = pd.read_excel(sys.argv[1], sheet_name=None, engine="calamine",
                       dtype={"Invoice": str, "StockCode": str, "Description": str, "Customer ID": str})
d = pd.concat(sheets, names=["Sheet"]).reset_index(level=0).reset_index(drop=True)
d["Value"] = d.Quantity * d.Price
code = d.StockCode.str.upper()

# 1 to 9 December 2010 is in both sheets, so one of the two copies goes out. Then the repeated rows.
twice = (d.Sheet == "Year 2009-2010") & (d.InvoiceDate >= "2010-12-01")
repeated = pd.Series(False, d.index)
repeated[~twice] = d[~twice].drop(columns="Sheet").duplicated()
# Order 556444 was typed wrong and taken back by a manual entry three minutes later, so it is no sale.
product = code.str.match(r"\d{5}|DCGS|GIFT_|PADS$|SP1002$") & (d.Invoice != "556444")
once = d[~twice & ~repeated]
p = d[product & ~twice & ~repeated]


def between(x, first, end):
    return x[(x.InvoiceDate >= first) & (x.InvoiceDate < end)]


now, before = between(p, "2010-12-01", "2011-12-01"), between(p, "2009-12-01", "2010-12-01")
uk = lambda x: x[x.Country == "United Kingdom"].Value.sum()
buyers = lambda x: set(x[(x.Value > 0) & x["Customer ID"].notna()]["Customer ID"])
stopped = buyers(before) - buyers(now)
spent = now[now["Customer ID"].isin(buyers(now))].groupby("Customer ID").Value.sum().sort_values(ascending=False)
december = lambda x: between(x, "2010-12-01", "2011-01-01").Value.sum()
at = lambda invoice: d[d.Invoice == invoice].InvoiceDate.min()
postage = code.isin(["POST", "DOT", "C2", "C3"])
amazon = code == "AMAZONFEE"

print(json.dumps({
    "r-rows": len(d),
    "r-now": now.Value.sum(),
    "r-grow": now.Value.sum() / before.Value.sum() - 1,
    "r-uk": uk(now) - uk(before),
    "r-abroad": (now.Value.sum() - uk(now)) - (before.Value.sum() - uk(before)),
    "r-lost": len(stopped),
    "r-lostval": before[before["Customer ID"].isin(stopped)].Value.sum(),
    "r-lostmax": before[before["Customer ID"].isin(stopped)].groupby("Customer ID").Value.sum().max(),
    "r-kept": 1 - len(stopped) / len(buyers(before)),
    "r-decplain": december(d),
    "r-dec": december(p),
    "r-decpct": december(d) / december(p) - 1,
    "r-top10": spent.head(round(len(spent) * 0.1)).sum() / spent.sum(),
    "r-nocust": now[now["Customer ID"].isna()].Value.sum() / now.Value.sum(),
    "r-birds": p[p.Invoice == "581483"].Value.sum(),
    "r-minutes": (at("C581484") - at("581483")).total_seconds() / 60,
    "r-raw": d.Value.sum(),
    "r-rawpct": d.Value.sum() / p.Value.sum() - 1,
    "r-twice": int(twice.sum()),
    "r-twiceval": d[twice].Value.sum(),
    "r-duprows": int(repeated.sum()),
    "r-dupval": d[repeated].Value.sum(),
    "r-typo": d[d.Invoice == "556444"].Value.sum(),
    "r-manual": once[(code == "M") | (d.Invoice == "556444")].Value.sum(),
    "r-post": once[postage].Value.sum(),
    "r-amazon": once[amazon].Value.sum(),
    "r-other": once[~product & ~postage & ~amazon].Value.sum(),
    "r-net": p.Value.sum(),
}, default=float, indent=1))
