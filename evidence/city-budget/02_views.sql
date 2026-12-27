-- The adopted budget by department, the way the signed ordinance prints it.
-- The city adds negative "Citywide" rows so that money moved between departments
-- is not counted twice. The ordinance takes them off at the bottom of the table,
-- so they stay out of the department lines here as well.
CREATE OR ALTER VIEW dbo.CityDepartmentBudget AS
SELECT FiscalYear, DeptCode, SUM(Amount) AS Budget
FROM dbo.CityBudget
WHERE Side = 'Spending'
  AND Item <> 'ELIMUC TRANSFER ADJ-USES CITY'
GROUP BY FiscalYear, DeptCode;
GO

-- Pay, budget against actual, on the same basis.
-- Left out of both sides: money the city only holds for others, such as the
-- pension fund, because the budget covers almost none of it.
CREATE OR ALTER VIEW dbo.CityPay AS
WITH both_tables AS (
    SELECT FiscalYear, DeptCode, Dept, FundType, Fund,
           Kind, Item, Amount AS Budget,
           CONVERT(decimal(18,2), 0) AS Spent
    FROM dbo.CityBudget
    WHERE Side = 'Spending'
    UNION ALL
    SELECT FiscalYear, DeptCode, Dept, FundType, Fund,
           Kind, Item, 0, Amount
    FROM dbo.CitySpending
    WHERE Side = 'Spending'
)
SELECT FiscalYear, DeptCode, Dept, Fund,
       CASE WHEN Item = 'Overtime' THEN 'Overtime'
            WHEN Kind = 'Salaries' THEN 'Other salaries'
            ELSE 'Benefits' END AS PayType,
       Budget, Spent
FROM both_tables
WHERE Kind IN ('Salaries', 'Mandatory Fringe Benefits')
  AND FundType NOT IN (
      'Agency Funds',
      'Component Units',
      'Investment Trust Fund',
      'Pension, Other Employee and Ot',
      'Private Purpose Trust Fund');
GO
