-- Every line must say PASS before the report is shown to anyone.
-- 06_break.sql damages the data on purpose and proves that each check can fail.
CREATE OR ALTER VIEW dbo.CityChecks AS
WITH police AS (
    -- Police overtime in the spending table, grouped the way the audit groups it
    SELECT s.FiscalYear, ISNULL(g.FundGroup, 'Other') AS FundGroup, SUM(s.Amount) AS Spent
    FROM dbo.CitySpending AS s
    LEFT JOIN (SELECT DISTINCT FundGroup FROM dbo.CityOvertimeAudit) AS g ON g.FundGroup = s.Fund
    WHERE s.DeptCode = 'POL' AND s.Item = 'Overtime' AND s.FiscalYear BETWEEN 2019 AND 2023
    GROUP BY s.FiscalYear, ISNULL(g.FundGroup, 'Other')
),
checks AS (
    SELECT 1 AS n, 'Budget rows loaded, against rows in the file' AS CheckName,
           229961.00 AS Expected, CONVERT(decimal(18,2), COUNT(*)) AS Actual FROM dbo.CityBudget
    UNION ALL
    SELECT 2, 'Spending rows loaded, against rows in the file',
           215127, COUNT(*) FROM dbo.CitySpending
    UNION ALL
    SELECT 3, 'Budget 2023-24, against the signed ordinance',
           14631715548, SUM(Amount) FROM dbo.CityBudget WHERE FiscalYear = 2024 AND Side = 'Spending'
    UNION ALL
    SELECT 4, 'Departments with a total that differs from the ordinance',
           0, COUNT(*)
    FROM (SELECT DeptCode, SUM(Published) AS Published FROM dbo.CityOrdinance GROUP BY DeptCode) AS o
    FULL JOIN (SELECT DeptCode, Budget FROM dbo.CityDepartmentBudget WHERE FiscalYear = 2024 AND Budget <> 0) AS b
           ON b.DeptCode = o.DeptCode
    WHERE o.Published <> b.Budget OR o.DeptCode IS NULL OR b.DeptCode IS NULL
    UNION ALL
    SELECT 5, 'Pay in the 2023-24 budget, against the ordinance',
           6723929669, SUM(Amount) FROM dbo.CityBudget
    WHERE FiscalYear = 2024 AND Side = 'Spending' AND Kind IN ('Salaries', 'Mandatory Fringe Benefits')
    UNION ALL
    SELECT 6, 'Revenue in the 2023-24 budget, against its spending',
           (SELECT SUM(Amount) FROM dbo.CityBudget WHERE FiscalYear = 2024 AND Side = 'Spending'),
           SUM(Amount) FROM dbo.CityBudget WHERE FiscalYear = 2024 AND Side = 'Revenue'
    UNION ALL
    SELECT 7, 'Police overtime figures more than $1 from the city''s audit',
           0, COUNT(*)
    FROM dbo.CityOvertimeAudit AS a
    FULL JOIN police AS p ON p.FiscalYear = a.FiscalYear AND p.FundGroup = a.FundGroup
    WHERE ABS(ISNULL(a.Published, 0) - ISNULL(p.Spent, 0)) > 1
    UNION ALL
    SELECT 8, 'Department codes in spending that the budget does not have',
           0, COUNT(DISTINCT s.DeptCode) FROM dbo.CitySpending AS s
    WHERE NOT EXISTS (SELECT 1 FROM dbo.CityBudget AS b WHERE b.DeptCode = s.DeptCode)
)
SELECT n, CheckName, Expected, Actual, Actual - Expected AS Gap,
       CASE WHEN Actual = Expected THEN 'PASS' ELSE 'FAIL' END AS Result
FROM checks;
GO

SELECT n, CheckName, Expected, Actual, Gap, Result
FROM dbo.CityChecks
ORDER BY n;
