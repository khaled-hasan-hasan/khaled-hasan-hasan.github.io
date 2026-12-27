-- Can the checks fail? Each test below damages the data or a view, runs every check,
-- notes which ones failed and undoes the damage. Run 01, 02 and 03 first.
SET NOCOUNT ON;
DECLARE @caught table (Test int, Damage varchar(80), CheckNo int);
DECLARE @view nvarchar(max);

-- 1. One row deleted
BEGIN TRANSACTION;
DELETE TOP (1) FROM dbo.ShopFile WHERE StockCode = 'POST';
INSERT @caught SELECT 1, 'One row deleted', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 2. The nine days of both sheets counted twice
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.ProductSales')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'WHERE Kind = ''Product''', 'WHERE Kind IN (''Product'', ''In both sheets'')');
EXEC (@view);
INSERT @caught SELECT 2, 'The nine days of both sheets counted twice', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 3. Repeated rows kept in the report
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.ProductSales')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'WHERE Kind = ''Product''', 'WHERE Kind IN (''Product'', ''Repeated row'')');
EXEC (@view);
INSERT @caught SELECT 3, 'Repeated rows kept in the report', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 4. Sales without a customer number lost on the way
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.ShopRows')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'FROM numbered', 'FROM numbered WHERE CustomerID IS NOT NULL');
EXEC (@view);
INSERT @caught SELECT 4, 'Sales without a customer number lost on the way', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 5. One price changed in one of the two sheets
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.ShopFile SET UnitPrice = UnitPrice + 1
WHERE Sheet = 'Year 2009-2010' AND InvoiceDate >= '20101201'
  AND StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%';
INSERT @caught SELECT 5, 'One price changed in one of the two sheets', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 6. A new fee code that nobody has looked at
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.ShopFile SET StockCode = 'NEWFEE' WHERE StockCode = 'M';
INSERT @caught SELECT 6, 'A new fee code that nobody has looked at', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 7. A cancelled order with a positive quantity
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.ShopFile SET Quantity = -Quantity
WHERE InvoiceNo LIKE 'C%' AND StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' AND UnitPrice > 0;
INSERT @caught SELECT 7, 'A cancelled order with a positive quantity', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 8. One sale dated in 2012
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.ShopFile SET InvoiceDate = '20120105'
WHERE StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%';
INSERT @caught SELECT 8, 'One sale dated in 2012', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 9. One product missing from the list of groups
BEGIN TRANSACTION;
DELETE FROM dbo.ProductGroup WHERE StockCode = '22423';
INSERT @caught SELECT 9, 'One product missing from the list of groups', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 10. The order typed wrong counted as a sale again
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.ShopRows')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'WHEN InvoiceNo = ''556444'' THEN ''Other''', '');
EXEC (@view);
INSERT @caught SELECT 10, 'The order typed wrong counted as a sale again', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 11. The manual entry that took it back deleted
BEGIN TRANSACTION;
DELETE FROM dbo.ShopFile WHERE InvoiceNo = 'C556445';
INSERT @caught SELECT 11, 'The manual entry that took it back deleted', n FROM dbo.ShopChecks WHERE Result = 'FAIL';
ROLLBACK;

SELECT Test, Damage, STRING_AGG(CheckNo, ', ') WITHIN GROUP (ORDER BY CheckNo) AS FailedChecks
FROM @caught GROUP BY Test, Damage ORDER BY Test;

-- Checks that no test could break. This must return no rows.
SELECT n, CheckName FROM dbo.ShopChecks WHERE n NOT IN (SELECT CheckNo FROM @caught);

-- The damage is gone: every check passes again. This must return no rows either.
SELECT n, CheckName FROM dbo.ShopChecks WHERE Result = 'FAIL';
