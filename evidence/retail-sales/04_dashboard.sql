-- The first page of the dashboard as plain queries, for the period it opens with:
-- December 2010 to November 2011, against the 12 months before.
-- Any other choice of filters: click a yellow number on the dashboard and copy its query.
SET NOCOUNT ON;
DECLARE @from date = '20101201', @end date = '20111201';

-- 1. The six cards. Nobody bought a negative amount: those rows are cancelled orders.
SELECT p.Period,
       SUM(s.Amount) AS Sales,
       COUNT(DISTINCT CASE WHEN s.Amount > 0 THEN s.InvoiceNo END) AS Orders,
       SUM(s.Amount) / COUNT(DISTINCT CASE WHEN s.Amount > 0 THEN s.InvoiceNo END) AS AverageOrder,
       COUNT(DISTINCT CASE WHEN s.Amount > 0 THEN s.CustomerID END) AS Customers,
       SUM(CASE WHEN s.Amount <> 0 THEN s.Quantity END) AS ItemsSold,
       -SUM(CASE WHEN s.Amount < 0 THEN s.Amount END)
           / SUM(CASE WHEN s.Amount > 0 THEN s.Amount END) AS CancelledShare
FROM (VALUES ('Now', @from, @end),
             ('A year before', DATEADD(year, -1, @from), DATEADD(year, -1, @end))) AS p (Period, FirstDay, NextDay)
JOIN dbo.ProductSales AS s ON s.SaleDate >= p.FirstDay AND s.SaleDate < p.NextDay
GROUP BY p.Period
ORDER BY p.Period DESC;

-- 2. Sales by month
SELECT DATETRUNC(month, SaleDate) AS SaleMonth, SUM(Amount) AS Sales,
       COUNT(DISTINCT CASE WHEN Amount > 0 THEN InvoiceNo END) AS Orders
FROM dbo.ProductSales
GROUP BY DATETRUNC(month, SaleDate)
ORDER BY SaleMonth;

-- 3. The best seller of each month, the picture under each bar
WITH products AS (
    SELECT DATETRUNC(month, SaleDate) AS SaleMonth, StockCode, SUM(Amount) AS Sales
    FROM dbo.ProductSales
    GROUP BY DATETRUNC(month, SaleDate), StockCode
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY SaleMonth ORDER BY Sales DESC) AS Place FROM products
)
SELECT r.SaleMonth, r.StockCode, g.Name, r.Sales
FROM ranked AS r
JOIN dbo.ProductGroup AS g ON g.StockCode = r.StockCode
WHERE r.Place = 1
ORDER BY r.SaleMonth;

-- 4. Sales by country, with the year before
SELECT Country,
       SUM(CASE WHEN SaleDate >= @from THEN Amount ELSE 0 END) AS Sales,
       SUM(CASE WHEN SaleDate < @from THEN Amount ELSE 0 END) AS YearBefore
FROM dbo.ProductSales
WHERE SaleDate >= DATEADD(year, -1, @from) AND SaleDate < @end
GROUP BY Country
ORDER BY Sales DESC;

-- 5. Sales by product group, with the year before
SELECT g.ProductGroup,
       SUM(CASE WHEN s.SaleDate >= @from THEN s.Amount ELSE 0 END) AS Sales,
       SUM(CASE WHEN s.SaleDate < @from THEN s.Amount ELSE 0 END) AS YearBefore
FROM dbo.ProductSales AS s
JOIN dbo.ProductGroup AS g ON g.StockCode = s.StockCode
WHERE s.SaleDate >= DATEADD(year, -1, @from) AND s.SaleDate < @end
GROUP BY g.ProductGroup
ORDER BY Sales DESC;

-- 6. Orders by weekday and hour. Day 1 is Monday.
SELECT DATEDIFF(day, 0, SaleDate) % 7 + 1 AS WeekDayNo, DATEPART(hour, InvoiceDate) AS SaleHour,
       COUNT(DISTINCT InvoiceNo) AS Orders
FROM dbo.ProductSales
WHERE Amount > 0 AND SaleDate >= @from AND SaleDate < @end
GROUP BY DATEDIFF(day, 0, SaleDate) % 7 + 1, DATEPART(hour, InvoiceDate)
ORDER BY WeekDayNo, SaleHour;

-- 7. Customers of the year before: who came back?
WITH was AS (
    SELECT CustomerID, SUM(Amount) AS Sales
    FROM dbo.ProductSales
    WHERE CustomerID IS NOT NULL AND SaleDate >= DATEADD(year, -1, @from) AND SaleDate < @from
    GROUP BY CustomerID HAVING MAX(Amount) > 0
), now AS (
    SELECT DISTINCT CustomerID FROM dbo.ProductSales
    WHERE Amount > 0 AND CustomerID IS NOT NULL AND SaleDate >= @from AND SaleDate < @end
)
SELECT CASE WHEN now.CustomerID IS NULL THEN 'Bought nothing since' ELSE 'Came back' END AS WhatHappened,
       COUNT(*) AS Customers, SUM(was.Sales) AS BoughtTheYearBefore
FROM was LEFT JOIN now ON now.CustomerID = was.CustomerID
GROUP BY CASE WHEN now.CustomerID IS NULL THEN 'Bought nothing since' ELSE 'Came back' END;

-- 8. From the plain sum of the file to the checked total
SELECT Kind, COUNT(*) AS RowsInFile, SUM(Amount) AS Amount
FROM dbo.ShopRows
GROUP BY Kind
ORDER BY ABS(SUM(Amount)) DESC;
