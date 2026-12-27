#!/bin/sh
# Downloads the two public tables from the City and County of San Francisco.
# Budget:               https://data.sf.gov/d/xdgd-c79v
# Spending and Revenue: https://data.sf.gov/d/bpnb-jwfb
# Licence: Open Data Commons Public Domain Dedication and License (PDDL).
# The city updates the spending table every week, so later downloads can differ slightly.
set -e
YEARS="fiscal_year between '2019' and '2026'"
COLS="fiscal_year,revenue_or_spending,department_code,department,fund_type,fund,fund_category,character_code,character,object,sub_object"

curl -fsS -G --compressed "https://data.sf.gov/resource/xdgd-c79v.csv" \
  --data-urlencode "\$select=$COLS,budget" \
  --data-urlencode "\$where=$YEARS" \
  --data-urlencode "\$order=:id" \
  --data-urlencode "\$limit=500000" -o sf_budget.csv

curl -fsS -G --compressed "https://data.sf.gov/resource/bpnb-jwfb.csv" \
  --data-urlencode "\$select=$COLS,related_govt_units,amount" \
  --data-urlencode "\$where=$YEARS" \
  --data-urlencode "\$order=:id" \
  --data-urlencode "\$limit=500000" -o sf_actual.csv
