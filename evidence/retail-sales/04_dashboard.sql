-- The tables behind the web dashboard. Each is a plain GROUP BY on the view.
SET NOCOUNT ON;

-- 1. Sold and cancelled, by month, country and product
SELECT 'fact' AS t, CONVERT(char(7), SaleDate, 126) AS SaleMonth, Country, UPPER(StockCode) AS Product,
       SUM(CASE WHEN Amount > 0 THEN Amount ELSE 0 END) AS Sold,
       -SUM(CASE WHEN Amount < 0 THEN Amount ELSE 0 END) AS Cancelled
FROM dbo.ProductSales
WHERE Amount <> 0
GROUP BY CONVERT(char(7), SaleDate, 126), Country, UPPER(StockCode);

-- 2. Orders with at least one sale
SELECT 'order' AS t, CONVERT(char(7), SaleDate, 126) AS SaleMonth, Country, COUNT(DISTINCT InvoiceNo) AS Orders
FROM dbo.ProductSales
WHERE Amount > 0
GROUP BY CONVERT(char(7), SaleDate, 126), Country;

-- 3. The plain sum of the table, for comparison
SELECT 'plain' AS t, CONVERT(char(7), InvoiceDate, 126) AS SaleMonth, Country, SUM(Quantity * UnitPrice) AS PlainSum
FROM dbo.OnlineRetail
GROUP BY CONVERT(char(7), InvoiceDate, 126), Country;

-- 4. Months in which each known customer bought
SELECT 'cust' AS t, CustomerID, Country, CONVERT(char(7), SaleDate, 126) AS SaleMonth,
       COUNT(DISTINCT CASE WHEN Amount > 0 THEN InvoiceNo END) AS Orders
FROM dbo.ProductSales
WHERE CustomerID IS NOT NULL AND Amount <> 0
GROUP BY CustomerID, Country, CONVERT(char(7), SaleDate, 126);

-- 5. The name used most often for each product
WITH names AS (
    SELECT UPPER(StockCode) AS Product, LTRIM(RTRIM(Description)) AS Name, COUNT(*) AS Uses,
           ROW_NUMBER() OVER (PARTITION BY UPPER(StockCode)
                              ORDER BY COUNT(*) DESC, LTRIM(RTRIM(Description))) AS n
    FROM dbo.ProductSales
    WHERE Description IS NOT NULL AND Amount <> 0
    GROUP BY UPPER(StockCode), LTRIM(RTRIM(Description))
)
SELECT 'name' AS t, Product, Name FROM names WHERE n = 1;
