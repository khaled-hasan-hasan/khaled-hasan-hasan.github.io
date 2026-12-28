"""The question of versions.mjs, put to pandas: which rows stand in only one of the two files?

    python versions.py "Online Retail.xlsx" online_retail_II.xlsx"""
import sys
import pandas as pd

names = ['order', 'product', 'description', 'quantity', 'date', 'price', 'customer', 'country']
old, new = (pd.read_excel(path, sheet_name=sheet, names=names, engine='calamine').astype(str) for path, sheet in ((sys.argv[1], 0), (sys.argv[2], 1)))
gap = new.value_counts().sub(old.value_counts(), fill_value=0).astype(int)
print(f'{len(old):,} rows in the old file, {len(new):,} in the new one')
print(f'{-gap[gap < 0].sum()} only in the old file, {gap[gap > 0].sum()} only in the new file')
print(gap[gap != 0].rename('times').reset_index().to_string(index=False))
