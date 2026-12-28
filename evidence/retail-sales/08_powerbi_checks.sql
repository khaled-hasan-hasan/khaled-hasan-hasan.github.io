-- The values the Power BI report must find again on its Checks page. "The year" is December 2010 to November 2011.
WITH y AS (SELECT * FROM dbo.ShopRows WHERE SaleDate >= '20101201' AND SaleDate < '20111201'),
     b AS (SELECT * FROM dbo.ShopRows WHERE SaleDate >= '20091201' AND SaleDate < '20101201'),
     ny AS (SELECT * FROM y WHERE Kind = 'Product'),
     nb AS (SELECT * FROM b WHERE Kind = 'Product'),
     cy AS (SELECT CustomerID, SUM(Amount) AS Net, COUNT(DISTINCT CASE WHEN Amount > 0 THEN InvoiceNo END) AS Orders FROM ny WHERE CustomerID IS NOT NULL GROUP BY CustomerID),
     cb AS (SELECT CustomerID, SUM(Amount) AS Net, COUNT(DISTINCT CASE WHEN Amount > 0 THEN InvoiceNo END) AS Orders FROM nb WHERE CustomerID IS NOT NULL GROUP BY CustomerID),
     best AS (SELECT Net, ROW_NUMBER() OVER (ORDER BY Net DESC, CustomerID) AS Place, COUNT(*) OVER () AS Buyers, SUM(Net) OVER () AS AllNet FROM cy WHERE Orders > 0)
SELECT v.No, v.Name, CONVERT(decimal(28, 8), v.Expected) AS Expected, v.Format
FROM (VALUES
    (1, 'Rows, against the rows in the Excel file', (SELECT COUNT(*) FROM dbo.ShopRows), '#,0'),
    (2, 'Every row of the file, added up', (SELECT SUM(Amount) FROM dbo.ShopRows), '£#,0.00'),
    (3, 'Checked sales in the whole file', (SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'Product'), '£#,0.00'),
    (4, 'Checked sales in the year', (SELECT SUM(Amount) FROM ny), '£#,0.00'),
    (5, 'Checked sales in the year before', (SELECT SUM(Amount) FROM nb), '£#,0.00'),
    (6, 'Orders', (SELECT COUNT(DISTINCT InvoiceNo) FROM ny WHERE Amount > 0), '#,0'),
    (7, 'Average order', (SELECT CONVERT(float, SUM(Amount)) / COUNT(DISTINCT CASE WHEN Amount > 0 THEN InvoiceNo END) FROM ny), '£#,0.00'),
    (8, 'Customers', (SELECT COUNT(DISTINCT CustomerID) FROM ny WHERE Amount > 0), '#,0'),
    (9, 'Share cancelled', (SELECT -CONVERT(float, SUM(CASE WHEN Amount < 0 THEN Amount END)) / CONVERT(float, SUM(CASE WHEN Amount > 0 THEN Amount END)) FROM ny), '0.00%'),
    (10, 'Items sold', (SELECT SUM(Quantity) FROM ny WHERE Amount <> 0), '#,0'),
    (11, 'Australia, change against the year before', (SELECT SUM(Amount) FROM ny WHERE Country = 'Australia') - (SELECT SUM(Amount) FROM nb WHERE Country = 'Australia'), '£#,0.00'),
    (12, 'Regency cakestand 3 tier, the best seller', (SELECT SUM(Amount) FROM ny WHERE StockCode = '22423'), '£#,0.00'),
    (13, 'December 2010, every row added up', (SELECT SUM(Amount) FROM y WHERE SaleDate < '20110101'), '£#,0.00'),
    (14, 'December 2010, checked', (SELECT SUM(Amount) FROM ny WHERE SaleDate < '20110101'), '£#,0.00'),
    (15, 'Customers from the year before who came back', (SELECT COUNT(*) FROM cb JOIN cy ON cy.CustomerID = cb.CustomerID WHERE cb.Orders > 0 AND cy.Orders > 0), '#,0'),
    (16, 'Customers who went quiet, and what they had bought', (SELECT SUM(cb.Net) FROM cb LEFT JOIN cy ON cy.CustomerID = cb.CustomerID WHERE cb.Orders > 0 AND ISNULL(cy.Orders, 0) = 0), '£#,0.00'),
    (17, 'Share of sales from the top 10% of customers', (SELECT CONVERT(float, SUM(CASE WHEN Place <= ROUND(Buyers / 10.0, 0) THEN Net END)) / CONVERT(float, MAX(AllNet)) FROM best), '0.00%'),
    (18, 'New in December 2009 and back eleven months later', (SELECT COUNT(DISTINCT s.CustomerNo) FROM dbo.Pbi_Sales AS s JOIN dbo.Pbi_Customer AS c ON c.CustomerNo = s.CustomerNo WHERE c.FirstMonthNo = 0 AND s.MonthsSinceFirst = 11 AND s.KindNo = 0), '#,0')
) AS v (No, Name, Expected, Format)
ORDER BY v.No;
