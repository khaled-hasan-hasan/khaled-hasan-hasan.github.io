-- Can the checks fail? Each test below damages the data or a view, runs every check,
-- notes which ones failed and undoes the damage. Run 01, 02 and 03 first.
SET NOCOUNT ON;
DECLARE @caught table (Test int, Damage varchar(80), CheckNo int);
DECLARE @view nvarchar(max);

-- 1. One row deleted
BEGIN TRANSACTION;
DELETE TOP (1) FROM dbo.OnlineRetail WHERE StockCode = 'POST';
INSERT @caught SELECT 1, 'One row deleted', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 2. Repeated rows kept in the report
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.ProductSales')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'WHERE CopyNo = 1', 'WHERE CopyNo >= 1');
EXEC (@view);
INSERT @caught SELECT 2, 'Repeated rows kept in the report', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 3. A new fee code that nobody has sorted
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.OnlineRetail SET StockCode = 'NEWFEE' WHERE StockCode = 'M';
INSERT @caught SELECT 3, 'A new fee code that nobody has sorted', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 4. A cancelled order with a positive quantity
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.OnlineRetail SET Quantity = -Quantity
WHERE InvoiceNo LIKE 'C%' AND StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' AND UnitPrice > 0;
INSERT @caught SELECT 4, 'A cancelled order with a positive quantity', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 5. One sale dated in 2012
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.OnlineRetail SET InvoiceDate = '20120105'
WHERE StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%';
INSERT @caught SELECT 5, 'One sale dated in 2012', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

SELECT Test, Damage, STRING_AGG(CheckNo, ', ') WITHIN GROUP (ORDER BY CheckNo) AS FailedChecks
FROM @caught GROUP BY Test, Damage ORDER BY Test;

-- Checks that no test could break. This must return no rows.
SELECT n, CheckName FROM dbo.ShopChecks WHERE n NOT IN (SELECT CheckNo FROM @caught);

-- The damage is gone: every check passes again. This must return no rows either.
SELECT n, CheckName FROM dbo.ShopChecks WHERE Result = 'FAIL';
