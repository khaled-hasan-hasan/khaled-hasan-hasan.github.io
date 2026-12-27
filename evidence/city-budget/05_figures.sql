-- The query behind each number on the page. Run 01 and 02 first.

-- San Francisco budget, 2023-24
SELECT SUM(Amount)
FROM dbo.CityBudget
WHERE Side = 'Spending' AND FiscalYear = 2024;

-- Public Health, budget 2023-24
SELECT Budget
FROM dbo.CityDepartmentBudget
WHERE FiscalYear = 2024 AND DeptCode = 'DPH';

-- Airport, budget 2023-24
SELECT Budget
FROM dbo.CityDepartmentBudget
WHERE FiscalYear = 2024 AND DeptCode = 'AIR';

-- Police, budget 2023-24
SELECT Budget
FROM dbo.CityDepartmentBudget
WHERE FiscalYear = 2024 AND DeptCode = 'POL';

-- Fire Department, budget 2023-24
SELECT Budget
FROM dbo.CityDepartmentBudget
WHERE FiscalYear = 2024 AND DeptCode = 'FIR';

-- Public Library, budget 2023-24
SELECT Budget
FROM dbo.CityDepartmentBudget
WHERE FiscalYear = 2024 AND DeptCode = 'LIB';

-- Police overtime, 2022-23
SELECT SUM(Amount)
FROM dbo.CitySpending
WHERE DeptCode = 'POL' AND Item = 'Overtime'
  AND FiscalYear = 2023;

-- Police overtime, 2018-19
SELECT SUM(Amount)
FROM dbo.CitySpending
WHERE DeptCode = 'POL' AND Item = 'Overtime'
  AND FiscalYear = 2019;

-- Departments compared with the signed ordinance
SELECT COUNT(DISTINCT DeptCode) FROM dbo.CityOrdinance;

-- Departments that differ from the signed ordinance
SELECT COUNT(*)
FROM (SELECT DeptCode, SUM(Published) AS Published
      FROM dbo.CityOrdinance GROUP BY DeptCode) AS o
LEFT JOIN dbo.CityDepartmentBudget AS b
       ON b.DeptCode = o.DeptCode AND b.FiscalYear = 2024
WHERE b.Budget IS NULL OR b.Budget <> o.Published;

-- Published figures compared: department totals, the city total and police overtime
SELECT (SELECT COUNT(DISTINCT DeptCode) FROM dbo.CityOrdinance)
     + 1
     + (SELECT COUNT(*) FROM dbo.CityOvertimeAudit);

-- Police overtime figures in the city audit
SELECT COUNT(*) FROM dbo.CityOvertimeAudit;

-- Rows in the two public tables, 2018-19 to 2025-26
SELECT (SELECT COUNT(*) FROM dbo.CityBudget)
     + (SELECT COUNT(*) FROM dbo.CitySpending);

-- Everything in the spending table, 2023-24
SELECT SUM(Amount)
FROM dbo.CitySpending
WHERE Side = 'Spending' AND FiscalYear = 2024;

-- Spending table minus the budget, 2023-24
SELECT (SELECT SUM(Amount) FROM dbo.CitySpending
        WHERE Side = 'Spending' AND FiscalYear = 2024)
     - (SELECT SUM(Amount) FROM dbo.CityBudget
        WHERE Side = 'Spending' AND FiscalYear = 2024);

-- How far over budget the plain comparison looks, 2023-24
SELECT (SELECT SUM(Amount) FROM dbo.CitySpending
        WHERE Side = 'Spending' AND FiscalYear = 2024)
     / (SELECT SUM(Amount) FROM dbo.CityBudget
        WHERE Side = 'Spending' AND FiscalYear = 2024) - 1;

-- Spending of money the city holds for others, 2023-24
SELECT SUM(Amount)
FROM dbo.CitySpending
WHERE Side = 'Spending' AND FiscalYear = 2024
  AND HeldForOthers = 'YES';

-- Negative rows for money moved between departments, 2023-24
SELECT SUM(Amount)
FROM dbo.CityBudget
WHERE Side = 'Spending' AND FiscalYear = 2024
  AND Kind = 'Transfer Adjustment - Uses';

-- Pay and benefits, budget 2023-24
SELECT SUM(Budget)
FROM dbo.CityPay
WHERE FiscalYear = 2024;

-- Pay and benefits, spent 2023-24
SELECT SUM(Spent)
FROM dbo.CityPay
WHERE FiscalYear = 2024;

-- Pay and benefits over budget, 2023-24
SELECT SUM(Spent) / SUM(Budget) - 1
FROM dbo.CityPay
WHERE FiscalYear = 2024;

-- Overtime, budget 2023-24
SELECT SUM(Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024;

-- Overtime, spent 2023-24
SELECT SUM(Spent)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024;

-- Overtime over budget, 2023-24, in dollars
SELECT SUM(Spent) - SUM(Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024;

-- Overtime over budget, 2023-24, as a share of the budget
SELECT SUM(Spent) / SUM(Budget) - 1
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024;

-- Salaries and benefits under budget, 2023-24
SELECT SUM(Budget) - SUM(Spent)
FROM dbo.CityPay
WHERE PayType <> 'Overtime' AND FiscalYear = 2024;

-- Share of the overtime gap from Police, Sheriff, Public Health and Transportation, 2023-24
SELECT SUM(CASE WHEN DeptCode IN ('POL','SHF','DPH','MTA')
                THEN Spent - Budget ELSE 0 END)
     / SUM(Spent - Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024;

-- Overtime over budget, 2018-19 to 2025-26, in dollars
SELECT SUM(Spent) - SUM(Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime';

-- Overtime over budget, 2025-26, as a share of the budget
SELECT SUM(Spent) / SUM(Budget) - 1
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2026;

-- Police overtime, budget 2023-24
SELECT SUM(Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024
  AND DeptCode = 'POL';

-- Police overtime, spent 2023-24
SELECT SUM(Spent)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024
  AND DeptCode = 'POL';

-- Budget for police overtime at private events, 2023-24
SELECT SUM(Budget)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024
  AND DeptCode = 'POL'
  AND Fund = 'SR Police Law Enforcement Svcs';

-- Police overtime for private events, 2023-24
SELECT SUM(Spent)
FROM dbo.CityPay
WHERE PayType = 'Overtime' AND FiscalYear = 2024
  AND DeptCode = 'POL'
  AND Fund = 'SR Police Law Enforcement Svcs';
