-- The files behind the Power BI report. Run 01 and 02 first.
SET NOCOUNT ON;

-- pay.csv: pay by year, department and type, budget and actual
SELECT FiscalYear, DeptCode, PayType, SUM(Budget) AS Budget, SUM(Spent) AS Spent
FROM dbo.CityPay
GROUP BY FiscalYear, DeptCode, PayType
HAVING SUM(Budget) <> 0 OR SUM(Spent) <> 0
ORDER BY FiscalYear, DeptCode, PayType;

-- budget_lines.csv: the whole 2023-24 budget by department and kind of spending.
-- ADJ holds the rows that take off money moved between departments.
SELECT d.DeptCode, d.Kind, SUM(d.Amount) AS Amount
FROM (SELECT CASE WHEN Item = 'ELIMUC TRANSFER ADJ-USES CITY' THEN 'ADJ' ELSE DeptCode END AS DeptCode,
             Kind, Amount
      FROM dbo.CityBudget
      WHERE Side = 'Spending' AND FiscalYear = 2024) AS d
GROUP BY d.DeptCode, d.Kind
HAVING SUM(d.Amount) <> 0
ORDER BY d.DeptCode, d.Kind;
