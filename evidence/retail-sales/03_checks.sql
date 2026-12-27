-- Every line must say PASS before the report is shown to anyone.
-- 06_break.sql damages the data on purpose and proves that each check can fail.
CREATE OR ALTER VIEW dbo.ShopChecks AS
WITH checks AS (
    SELECT 1 AS n, 'Rows loaded, against rows in the file' AS CheckName,
           CONVERT(decimal(18,4), 541909) AS Expected,
           CONVERT(decimal(18,4), COUNT(*)) AS Actual FROM dbo.OnlineRetail
    UNION ALL
    SELECT 2, 'Plain sum minus every row taken out, against product sales',
           (SELECT SUM(Amount) FROM dbo.ProductSales),
           (SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail)
         - (SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail
            WHERE NOT (StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' OR StockCode LIKE 'DCGS%'
                       OR StockCode LIKE 'gift%' OR StockCode LIKE 'PADS%'))
         - (SELECT SUM((c.Copies - 1) * c.Value) FROM (
                SELECT COUNT(*) AS Copies, Quantity * UnitPrice AS Value
                FROM dbo.OnlineRetail
                WHERE StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' OR StockCode LIKE 'DCGS%'
                   OR StockCode LIKE 'gift%' OR StockCode LIKE 'PADS%'
                GROUP BY InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country) AS c)
    UNION ALL
    SELECT 3, 'Stock codes that nobody has sorted into a group yet',
           0, COUNT(DISTINCT StockCode) FROM dbo.RowKind
           WHERE Kind = 'Other'
             AND StockCode NOT IN ('M', 'D', 'S', 'B', 'CRUK', 'BANK CHARGES')
    UNION ALL
    SELECT 4, 'Product sales in the list of reasons, against the report',
           (SELECT SUM(Amount) FROM dbo.ProductSales),
           SUM(Amount) FROM dbo.RowKind WHERE Kind = 'Product'
    UNION ALL
    SELECT 5, 'Cancelled invoices with a positive amount',
           0, COUNT(*) FROM dbo.ProductSales WHERE InvoiceNo LIKE 'C%' AND Amount > 0
    UNION ALL
    SELECT 6, 'Rows in the view, against distinct product rows in the file',
           (SELECT COUNT(*) FROM (
                SELECT DISTINCT * FROM dbo.OnlineRetail
                WHERE StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' OR StockCode LIKE 'DCGS%'
                   OR StockCode LIKE 'gift%' OR StockCode LIKE 'PADS%') AS d),
           COUNT(*) FROM dbo.ProductSales
    UNION ALL
    SELECT 7, 'Sales dated outside the file''s period',
           0, COUNT(*) FROM dbo.ProductSales WHERE SaleDate < '20101201' OR SaleDate > '20111209'
)
SELECT n, CheckName, Expected, Actual, Actual - Expected AS Gap,
       CASE WHEN Actual = Expected THEN 'PASS' ELSE 'FAIL' END AS Result
FROM checks;
GO

SELECT n, CheckName, Expected, Actual, Gap, Result
FROM dbo.ShopChecks
ORDER BY n;
