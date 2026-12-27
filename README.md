# Khaled Hasan

Source of [smartdatavisions.online](https://smartdatavisions.online), served by GitHub Pages with no build step.

| Path | What it is |
| --- | --- |
| `index.html`, `ar/` | Home page in English and Arabic |
| `work/city-budget/` | San Francisco's budget against its spending, matched to the signed ordinance |
| `work/city-budget/handover/` | Sample handover document, as a page and a PDF |
| `work/hotel-bookings/` | Two hotel revenue reports that agree in total and differ every month |
| `work/retail-sales/` | Sales dashboard on the Online Retail dataset |
| `evidence/` | Every number on the site with its query, plus the SQL, the Python and the checks |
| `tools/compare/` | Free checker that compares two CSV exports in the browser |
| `zoho-analytics-to-power-bi/` | Migration guide |
| `assets/`, `data/` | Styles, scripts, fonts and the summarised data behind the dashboards |

## Run the checks yourself

Each folder in `evidence/` has the same files. Run them in order on SQL Server:

1. `01_load.sql` loads the original files
2. `02_views.sql` holds the definitions (`02_view.sql` for the shop)
3. `03_checks.sql` must say PASS on every line
4. `05_figures.sql` has one query for each number on the site
5. `06_break.sql` damages the data on purpose and shows which checks notice

`check.py` works out the same numbers in Python, from the original files.

## Data

- Budget, and Spending and Revenue, City and County of San Francisco, public domain (PDDL)
- Hotel booking demand datasets, Antonio, de Almeida and Nunes, Data in Brief 22, 2019, CC BY 4.0
- Online Retail, Daqing Chen, UCI Machine Learning Repository, 2015, CC BY 4.0

Fonts are listed in `assets/fonts/LICENSES.txt`.

## Contact

- Email: khaled.habdo@gmail.com
- LinkedIn: [khaled-hasan-abdo](https://www.linkedin.com/in/khaled-hasan-abdo)
