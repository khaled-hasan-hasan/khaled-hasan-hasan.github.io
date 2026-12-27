-- Every line must say PASS before the report is shown to anyone.
-- 06_break.sql damages the data on purpose and proves that each check can fail.
CREATE OR ALTER VIEW dbo.ShopChecks AS
WITH product_rows AS (
    -- The product rule written a second time, straight from the file, without the report's view.
    -- DISTINCT takes out the nine shared days and the repeated rows in one go.
    SELECT DISTINCT InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country
    FROM dbo.ShopFile
    WHERE (StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%' OR StockCode LIKE 'DCGS%'
           OR StockCode LIKE 'gift[_]%' OR StockCode IN ('PADS', 'SP1002'))
      AND InvoiceNo <> '556444' -- typed wrong and taken back, see check 10
),
checks AS (
    SELECT 1 AS n, 'Rows loaded, against rows in the Excel file' AS CheckName,
           CONVERT(decimal(18,4), 1067371) AS Expected,
           CONVERT(decimal(18,4), COUNT(*)) AS Actual FROM dbo.ShopFile
    UNION ALL
    SELECT 2, 'Rows of the nine shared days that are in the first sheet only',
           0, COUNT(*) FROM (
               SELECT InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country
               FROM dbo.ShopFile WHERE Sheet = 'Year 2009-2010' AND InvoiceDate >= '20101201'
               EXCEPT
               SELECT InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country
               FROM dbo.ShopFile WHERE Sheet = 'Year 2010-2011') AS missing
    UNION ALL
    SELECT 3, 'Plain sum of the file, against every row kept or left out',
           (SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile),
           SUM(Amount) FROM dbo.ShopRows
    UNION ALL
    SELECT 4, 'Rows in the report, against different product rows in the file',
           (SELECT COUNT(*) FROM product_rows),
           COUNT(*) FROM dbo.ProductSales
    UNION ALL
    SELECT 5, 'Sales in the report, against the same rows added up from the file',
           (SELECT SUM(Quantity * UnitPrice) FROM product_rows),
           SUM(Amount) FROM dbo.ProductSales
    UNION ALL
    SELECT 6, 'Codes that are not products and that nobody has looked at',
           0, COUNT(DISTINCT StockCode) FROM dbo.ShopRows
           WHERE Kind = 'Other' AND InvoiceNo <> '556444'
             AND StockCode NOT IN ('M', 'D', 'S', 'B', 'CRUK', 'BANK CHARGES', 'GIFT',
                                   'ADJUST', 'ADJUST2', 'TEST001', 'TEST002')
    UNION ALL
    SELECT 7, 'Cancelled invoices with a positive amount',
           0, COUNT(*) FROM dbo.ProductSales WHERE InvoiceNo LIKE 'C%' AND Amount > 0
    UNION ALL
    SELECT 8, 'Sales dated outside the period of the file',
           0, COUNT(*) FROM dbo.ProductSales WHERE SaleDate < '20091201' OR SaleDate > '20111209'
    UNION ALL
    SELECT 9, 'Products without a group',
           0, COUNT(DISTINCT s.StockCode) FROM dbo.ProductSales AS s
           LEFT JOIN dbo.ProductGroup AS g ON g.StockCode = s.StockCode
           WHERE g.ProductGroup IS NULL
    UNION ALL
    SELECT 10, 'The order typed wrong, with the manual entry that took it back',
           0, SUM(Amount) FROM dbo.ShopRows WHERE InvoiceNo IN ('556444', 'C556445')
)
SELECT n, CheckName, Expected, Actual, Actual - Expected AS Gap,
       CASE WHEN Actual = Expected THEN 'PASS' ELSE 'FAIL' END AS Result
FROM checks;
GO

SELECT n, CheckName, Expected, Actual, Gap, Result
FROM dbo.ShopChecks
ORDER BY n;
