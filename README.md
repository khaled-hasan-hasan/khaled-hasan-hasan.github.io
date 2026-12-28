# Khaled Hasan

Source of [smartdatavisions.online](https://smartdatavisions.online), served by GitHub Pages with no build step.

| Path | What it is |
| --- | --- |
| `index.html`, `ar/` | Home page in English and Arabic |
| `work/retail-sales/` | Live dashboard made from an Excel file with 1,067,371 rows, also in `ar/work/retail-sales/` |
| `work/city-budget/` | San Francisco's budget against its spending, matched to the signed ordinance |
| `work/city-budget/handover/` | Sample handover document, as a page and a PDF |
| `work/hotel-bookings/` | Two hotel revenue reports that agree in total and differ every month |
| `evidence/` | Every number on the site with its query, plus the SQL, the Python and the checks |
| `excel-to-dashboard/` | Free tool that turns a visitor's Excel or CSV file into a dashboard inside the browser, also in `ar/excel-to-dashboard/` |
| `num2sql/` | Free checker for the numbers in an AI-written report, also in `ar/num2sql/` |
| `tools/compare/` | Free checker that compares two CSV exports in the browser |
| `zoho-analytics-to-power-bi/` | Migration guide |
| `assets/dash/` | The shop dashboard: its data file, the calculations, the drawing code and the SQL it shows |
| `assets/instant/` | The Excel to dashboard tool: reading the file, finding the table, choosing the charts, drawing them |
| `assets/`, `data/` | Styles, scripts, fonts and the summarised data behind the other pages |

## Run the checks yourself

Each report has a folder in `evidence/` with the same files. Run them in order on SQL Server:

1. `01_load.sql` loads the original files (`00_sheets.py` first for the shop)
2. `02_views.sql` holds the definitions (`02_view.sql` for the shop)
3. `03_checks.sql` must say PASS on every line
4. `05_figures.sql` has one query for each number on the site
5. `06_break.sql` damages the data on purpose and shows which checks notice

`check.py` works out the same numbers in Python, from the original files.

## Check the Excel to dashboard tool

In `evidence/excel-to-dashboard/`, with Node 22 and Python 3 (pandas, openpyxl, python-calamine):

1. `get.sh` downloads the public files listed in `files.csv` and compares their SHA-256 fingerprints
2. `node show.mjs files shown` writes down every number the dashboard shows for 20 random choices in each file
3. `python check.py files shown` works the numbers out again with pandas
4. `python break.py files shown` changes results on purpose and counts how many `check.py` catches
5. `python formulas.py files shown` tries the tool's Excel formulas in the original workbooks with LibreOffice

## Data

- Budget, and Spending and Revenue, City and County of San Francisco, public domain (PDDL)
- Hotel booking demand datasets, Antonio, de Almeida and Nunes, Data in Brief 22, 2019, CC BY 4.0
- Online Retail II, Daqing Chen, UCI Machine Learning Repository, 2019, CC BY 4.0

Fonts are listed in `assets/fonts/LICENSES.txt`.

## Contact

- Email: khaled@smartdatavisions.online
- LinkedIn: [khaled-hasan-abdo](https://www.linkedin.com/in/khaled-hasan-abdo)
