-- Can the checks fail? Each test below damages the data or a view, runs every check,
-- notes which ones failed and undoes the damage. Run 01, 02 and 03 first.
SET NOCOUNT ON;
DECLARE @caught table (Test int, Damage varchar(80), CheckNo int);
DECLARE @view nvarchar(max);

-- 1. One budget row deleted
BEGIN TRANSACTION;
DELETE TOP (1) FROM dbo.CityBudget
WHERE FiscalYear = 2024 AND Side = 'Spending' AND Amount > 0;
INSERT @caught SELECT 1, 'One budget row deleted', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 2. $1 added to one salary row in the budget
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.CityBudget SET Amount = Amount + 1
WHERE FiscalYear = 2024 AND Side = 'Spending' AND Kind = 'Salaries';
INSERT @caught SELECT 2, '$1 added to one salary row in the budget', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 3. One police overtime row loaded twice
BEGIN TRANSACTION;
INSERT dbo.CitySpending
SELECT TOP (1) * FROM dbo.CitySpending
WHERE FiscalYear = 2023 AND DeptCode = 'POL' AND Item = 'Overtime' AND Amount > 1;
INSERT @caught SELECT 3, 'One police overtime row loaded twice', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 4. $2 added to one police overtime row
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.CitySpending SET Amount = Amount + 2
WHERE FiscalYear = 2023 AND DeptCode = 'POL' AND Item = 'Overtime';
INSERT @caught SELECT 4, '$2 added to one police overtime row', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 5. A wrong department code on one spending row
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.CitySpending SET DeptCode = 'XXX';
INSERT @caught SELECT 5, 'A wrong department code on one spending row', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 6. Moved money left inside a department total
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.CityDepartmentBudget')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'AND Item <> ''ELIMUC TRANSFER ADJ-USES CITY''', '');
EXEC (@view);
INSERT @caught SELECT 6, 'Moved money left inside a department total', n FROM dbo.CityChecks WHERE Result = 'FAIL';
ROLLBACK;

SELECT Test, Damage, STRING_AGG(CheckNo, ', ') WITHIN GROUP (ORDER BY CheckNo) AS FailedChecks
FROM @caught GROUP BY Test, Damage ORDER BY Test;

-- Checks that no test could break. This must return no rows.
SELECT n, CheckName FROM dbo.CityChecks WHERE n NOT IN (SELECT CheckNo FROM @caught);

-- The damage is gone: every check passes again. This must return no rows either.
SELECT n, CheckName FROM dbo.CityChecks WHERE Result = 'FAIL';
