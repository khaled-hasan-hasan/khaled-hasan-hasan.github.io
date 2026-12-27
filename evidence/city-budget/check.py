"""The same numbers again without SQL Server, straight from the city's files.

Usage: python check.py sf_budget.csv sf_actual.csv
Prints one JSON object: number id -> value.
"""
import json
import pathlib
import sys

import pandas as pd

here = pathlib.Path(__file__).parent
budget = pd.read_csv(sys.argv[1], dtype=str, keep_default_na=False)
spending = pd.read_csv(sys.argv[2], dtype=str, keep_default_na=False)
ordinance = pd.read_csv(here / "ordinance_2023-24.csv", keep_default_na=False)
audit = pd.read_csv(here / "police_overtime_audit.csv")

budget["value"] = pd.to_numeric(budget.budget)
spending["value"] = pd.to_numeric(spending.amount)
rows = len(budget) + len(spending)
budget = budget[budget.revenue_or_spending == "Spending"]
spending = spending[spending.revenue_or_spending == "Spending"]
b24, s24 = budget[budget.fiscal_year == "2024"], spending[spending.fiscal_year == "2024"]

# Department totals the way the ordinance prints them
dept = b24[b24.object != "ELIMUC TRANSFER ADJ-USES CITY"].groupby("department_code").value.sum()
published = ordinance.groupby("department_code").published_total.sum()


def police_overtime(year):
    d = spending[(spending.department_code == "POL") & (spending.object == "Overtime")]
    return d[d.fiscal_year == year].value.sum()


# Pay on the same basis: without money the city only holds for others
OTHERS = ["Agency Funds", "Component Units", "Investment Trust Fund",
          "Pension, Other Employee and Ot", "Private Purpose Trust Fund"]


def pay(d):
    d = d[d.character.isin(["Salaries", "Mandatory Fringe Benefits"]) & ~d.fund_type.isin(OTHERS)]
    return d.assign(overtime=d.object == "Overtime")


pb, ps = pay(budget), pay(spending)
pb24, ps24 = pb[pb.fiscal_year == "2024"], ps[ps.fiscal_year == "2024"]
ob, os_ = pb[pb.overtime], ps[ps.overtime]
ob24, os24 = pb24[pb24.overtime], ps24[ps24.overtime]
big = ["POL", "SHF", "DPH", "MTA"]
gap = os24.value.sum() - ob24.value.sum()

out = {
    "c-total": b24.value.sum(),
    "c-dph": dept["DPH"],
    "c-air": dept["AIR"],
    "c-pol": dept["POL"],
    "c-fir": dept["FIR"],
    "c-lib": dept["LIB"],
    "c-ot23": police_overtime("2023"),
    "c-ot19": police_overtime("2019"),
    "c-depts": published.size,
    "c-diffs": int((dept.reindex(published.index) != published).sum()),
    "c-pubs": published.size + 1 + len(audit),
    "c-audits": len(audit),
    "c-rows": rows,
    "c-plain": s24.value.sum(),
    "c-plaingap": s24.value.sum() - b24.value.sum(),
    "c-plainpct": s24.value.sum() / b24.value.sum() - 1,
    "c-held": s24[s24.related_govt_units == "YES"].value.sum(),
    "c-adj": b24[b24.character == "Transfer Adjustment - Uses"].value.sum(),
    "c-paybud": pb24.value.sum(),
    "c-payact": ps24.value.sum(),
    "c-paypct": ps24.value.sum() / pb24.value.sum() - 1,
    "c-otbud": ob24.value.sum(),
    "c-otact": os24.value.sum(),
    "c-otgap": gap,
    "c-otpct": os24.value.sum() / ob24.value.sum() - 1,
    "c-otherpay": pb24[~pb24.overtime].value.sum() - ps24[~ps24.overtime].value.sum(),
    "c-top4": (os24[os24.department_code.isin(big)].value.sum()
               - ob24[ob24.department_code.isin(big)].value.sum()) / gap,
    "c-ot8": os_.value.sum() - ob.value.sum(),
    "c-ot26": os_[os_.fiscal_year == "2026"].value.sum() / ob[ob.fiscal_year == "2026"].value.sum() - 1,
    "c-polbud": ob24[ob24.department_code == "POL"].value.sum(),
    "c-polact": os24[os24.department_code == "POL"].value.sum(),
    "c-evbud": ob24[(ob24.department_code == "POL")
                    & (ob24.fund == "SR Police Law Enforcement Svcs")].value.sum(),
    "c-polevents": os24[(os24.department_code == "POL")
                        & (os24.fund == "SR Police Law Enforcement Svcs")].value.sum(),
}
print(json.dumps({k: float(v) for k, v in out.items()}, indent=1))
