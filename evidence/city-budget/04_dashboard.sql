-- The tables behind the web dashboard.
SET NOCOUNT ON;

-- 1. Pay by year, department and type, budget and actual
SELECT 'pay' AS t, FiscalYear, DeptCode, PayType, SUM(Budget) AS Budget, SUM(Spent) AS Spent
FROM dbo.CityPay
GROUP BY FiscalYear, DeptCode, PayType
HAVING SUM(Budget) <> 0 OR SUM(Spent) <> 0;

-- 2. Every department against the signed ordinance
SELECT 'dept' AS t, o.DeptCode, MIN(o.PdfPage) AS PdfPage, o.Published, b.Budget, b.Budget - o.Published AS Gap
FROM (SELECT DeptCode, SUM(Published) AS Published, MIN(PdfPage) AS PdfPage
      FROM dbo.CityOrdinance GROUP BY DeptCode) AS o
LEFT JOIN dbo.CityDepartmentBudget AS b ON b.DeptCode = o.DeptCode AND b.FiscalYear = 2024
GROUP BY o.DeptCode, o.Published, b.Budget;

-- 3. Police overtime by year against the city's audit
SELECT 'audit' AS t, a.FiscalYear, a.Published, s.Spent
FROM (SELECT FiscalYear, SUM(Published) AS Published FROM dbo.CityOvertimeAudit GROUP BY FiscalYear) AS a
JOIN (SELECT FiscalYear, SUM(Amount) AS Spent FROM dbo.CitySpending
      WHERE DeptCode = 'POL' AND Item = 'Overtime' GROUP BY FiscalYear) AS s
  ON s.FiscalYear = a.FiscalYear;
