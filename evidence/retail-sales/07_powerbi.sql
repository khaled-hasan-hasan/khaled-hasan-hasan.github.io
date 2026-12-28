-- The tables behind the Power BI report. Each view becomes one file in powerbi/data.
-- Run 01_load.sql and 02_view.sql first.

CREATE OR ALTER VIEW dbo.Pbi_Country AS
SELECT ROW_NUMBER() OVER (ORDER BY Country) AS CountryNo, Country
FROM (SELECT DISTINCT Country FROM dbo.ShopRows) AS c;
GO

CREATE OR ALTER VIEW dbo.Pbi_Product AS
SELECT ROW_NUMBER() OVER (ORDER BY g.StockCode) AS ProductNo, g.StockCode, g.Name,
       CASE WHEN k.Products > 0 THEN g.ProductGroup ELSE 'Not a product' END AS ProductGroup
FROM dbo.ProductGroup AS g
JOIN (SELECT StockCode, SUM(CASE WHEN Kind = 'Product' THEN 1 ELSE 0 END) AS Products
      FROM dbo.ShopRows GROUP BY StockCode) AS k ON k.StockCode = g.StockCode;
GO

-- Month 0 is December 2009 and month 24 is December 2011. The file stops on 9 December 2011,
-- so month 24 has no year before to be compared with.
CREATE OR ALTER VIEW dbo.Pbi_Date AS
SELECT d.SaleDate, m.MonthNo,
       CASE WHEN m.MonthNo BETWEEN 12 AND 23 THEN m.MonthNo - 12 ELSE -1 END AS MonthNoAYearBefore,
       FORMAT(d.SaleDate, 'MMM yyyy', 'en-US') AS MonthName, FORMAT(d.SaleDate, 'MMM', 'en-US') AS ShortMonth,
       m.MonthNo % 12 + 1 AS PlaceInYear, m.MonthNo / 12 + 1 AS PeriodNo,
       CASE m.MonthNo / 12 WHEN 0 THEN 'Dec 2009 to Nov 2010' WHEN 1 THEN 'Dec 2010 to Nov 2011' ELSE '1 to 9 Dec 2011' END AS Period,
       DATEDIFF(day, 0, d.SaleDate) % 7 + 1 AS WeekdayNo, FORMAT(d.SaleDate, 'ddd', 'en-US') AS Weekday
FROM (SELECT DATEADD(day, value, CONVERT(date, '20091201')) AS SaleDate FROM GENERATE_SERIES(0, 738)) AS d
CROSS APPLY (SELECT DATEDIFF(month, '20091201', d.SaleDate) AS MonthNo) AS m;
GO

-- Where each customer last ordered from, and the month of the first order. Customer 0 stands for no number.
CREATE OR ALTER VIEW dbo.Pbi_Customer AS
WITH orders AS (
    SELECT ISNULL(CustomerID, 0) AS CustomerNo, Country,
           ROW_NUMBER() OVER (PARTITION BY ISNULL(CustomerID, 0) ORDER BY InvoiceDate DESC, InvoiceNo DESC, Country) AS Place
    FROM dbo.ShopRows
)
SELECT o.CustomerNo, CASE WHEN o.CustomerNo > 0 THEN o.Country END AS Country,
       DATEDIFF(month, '20091201', f.FirstMonth) AS FirstMonthNo
FROM orders AS o
LEFT JOIN dbo.FirstOrder AS f ON f.CustomerID = o.CustomerNo
WHERE o.Place = 1;
GO

-- Every row of the file, the ones that don't count included.
-- KindNo: 0 sold, 1 cancelled, 2 no price, 3 in both sheets, 4 repeated row, 5 postage, 6 Amazon fee, 7 other.
-- MonthsSinceFirst: months since the customer's first order. 0 is the first month, -1 means no customer number,
-- -2 is a cancellation from before the first order in the file.
CREATE OR ALTER VIEW dbo.Pbi_Sales AS
SELECT r.InvoiceNo, r.SaleDate, DATEPART(hour, r.InvoiceDate) AS HourNo, p.ProductNo,
       ISNULL(r.CustomerID, 0) AS CustomerNo, c.CountryNo,
       CASE WHEN r.CustomerID IS NULL THEN -1
            WHEN f.FirstMonth IS NULL OR r.SaleDate < f.FirstMonth THEN -2
            ELSE DATEDIFF(month, f.FirstMonth, r.SaleDate) END AS MonthsSinceFirst,
       CASE r.Kind WHEN 'Product' THEN CASE SIGN(r.Amount) WHEN 1 THEN 0 WHEN -1 THEN 1 ELSE 2 END
                   WHEN 'In both sheets' THEN 3 WHEN 'Repeated row' THEN 4
                   WHEN 'Postage' THEN 5 WHEN 'Amazon fee' THEN 6 ELSE 7 END AS KindNo,
       r.Quantity, r.Amount
FROM dbo.ShopRows AS r
JOIN dbo.Pbi_Product AS p ON p.StockCode = r.StockCode
JOIN dbo.Pbi_Country AS c ON c.Country = r.Country
LEFT JOIN dbo.FirstOrder AS f ON f.CustomerID = r.CustomerID;
GO

-- For every product, the five others that are most often in the same order, December 2010 to November 2011.
CREATE OR ALTER VIEW dbo.Pbi_Together AS
WITH lines AS (
    SELECT DISTINCT InvoiceNo, ProductNo FROM dbo.Pbi_Sales
    WHERE KindNo = 0 AND SaleDate >= '20101201' AND SaleDate < '20111201'
), pairs AS (
    SELECT a.ProductNo, b.ProductNo AS OtherProductNo, COUNT(*) AS OrdersTogether,
           ROW_NUMBER() OVER (PARTITION BY a.ProductNo ORDER BY COUNT(*) DESC, b.ProductNo) AS Place
    FROM lines AS a
    JOIN lines AS b ON b.InvoiceNo = a.InvoiceNo AND b.ProductNo <> a.ProductNo
    GROUP BY a.ProductNo, b.ProductNo
)
SELECT ProductNo, OtherProductNo, OrdersTogether, Place FROM pairs WHERE Place <= 5 AND OrdersTogether > 1;
GO
