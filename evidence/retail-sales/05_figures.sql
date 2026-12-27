-- The query behind each number on the page. Run 01 and 02 first.

-- Rows in the Excel file, two sheets
SELECT COUNT(*) FROM dbo.ShopFile;

-- Product sales, December 2010 to November 2011
SELECT SUM(Amount) FROM dbo.ProductSales
WHERE SaleDate >= '20101201' AND SaleDate < '20111201';

-- Sales against the 12 months before
SELECT (SELECT SUM(Amount) FROM dbo.ProductSales
        WHERE SaleDate >= '20101201' AND SaleDate < '20111201')
     / (SELECT SUM(Amount) FROM dbo.ProductSales
        WHERE SaleDate >= '20091201' AND SaleDate < '20101201') - 1;

-- Sales in the UK, change against the 12 months before
SELECT SUM(CASE WHEN SaleDate >= '20101201' AND SaleDate < '20111201' THEN Amount ELSE 0 END)
     - SUM(CASE WHEN SaleDate >= '20091201' AND SaleDate < '20101201' THEN Amount ELSE 0 END)
FROM dbo.ProductSales
WHERE Country = 'United Kingdom';

-- Sales in all other countries, change against the 12 months before
SELECT SUM(CASE WHEN SaleDate >= '20101201' AND SaleDate < '20111201' THEN Amount ELSE 0 END)
     - SUM(CASE WHEN SaleDate >= '20091201' AND SaleDate < '20101201' THEN Amount ELSE 0 END)
FROM dbo.ProductSales
WHERE Country <> 'United Kingdom';

-- Customers of the year before who then bought nothing for 12 months
SELECT COUNT(DISTINCT b.CustomerID)
FROM dbo.ProductSales AS b
WHERE b.SaleDate >= '20091201' AND b.SaleDate < '20101201'
  AND b.CustomerID IN (SELECT CustomerID FROM dbo.ProductSales WHERE Amount > 0 AND SaleDate >= '20091201' AND SaleDate < '20101201')
  AND b.CustomerID NOT IN (SELECT CustomerID FROM dbo.ProductSales WHERE Amount > 0 AND SaleDate >= '20101201' AND SaleDate < '20111201'
                           AND CustomerID IS NOT NULL);

-- What those customers had bought in the year before
SELECT SUM(b.Amount)
FROM dbo.ProductSales AS b
WHERE b.SaleDate >= '20091201' AND b.SaleDate < '20101201'
  AND b.CustomerID IN (SELECT CustomerID FROM dbo.ProductSales WHERE Amount > 0 AND SaleDate >= '20091201' AND SaleDate < '20101201')
  AND b.CustomerID NOT IN (SELECT CustomerID FROM dbo.ProductSales WHERE Amount > 0 AND SaleDate >= '20101201' AND SaleDate < '20111201'
                           AND CustomerID IS NOT NULL);

-- The largest of those customers, by what they had bought in the year before
SELECT MAX(v) FROM (
    SELECT SUM(b.Amount) AS v
    FROM dbo.ProductSales AS b
    WHERE b.SaleDate >= '20091201' AND b.SaleDate < '20101201'
      AND b.CustomerID NOT IN (SELECT CustomerID FROM dbo.ProductSales WHERE Amount > 0 AND SaleDate >= '20101201' AND SaleDate < '20111201'
                               AND CustomerID IS NOT NULL)
    GROUP BY b.CustomerID) AS c;

-- Share of the customers of the year before who bought again
WITH was AS (
    SELECT DISTINCT CustomerID FROM dbo.ProductSales
    WHERE Amount > 0 AND CustomerID IS NOT NULL AND SaleDate >= '20091201' AND SaleDate < '20101201'
), now AS (
    SELECT DISTINCT CustomerID FROM dbo.ProductSales
    WHERE Amount > 0 AND CustomerID IS NOT NULL AND SaleDate >= '20101201' AND SaleDate < '20111201'
)
SELECT AVG(CASE WHEN now.CustomerID IS NULL THEN 0.0 ELSE 1 END)
FROM was LEFT JOIN now ON now.CustomerID = was.CustomerID;

-- December 2010, every row of the file added up
SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile
WHERE InvoiceDate >= '20101201' AND InvoiceDate < '20110101';

-- December 2010, product sales after the checks
SELECT SUM(Amount) FROM dbo.ProductSales
WHERE SaleDate >= '20101201' AND SaleDate < '20110101';

-- December 2010: how far too high the plain sum is
SELECT (SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile
        WHERE InvoiceDate >= '20101201' AND InvoiceDate < '20110101')
     / (SELECT SUM(Amount) FROM dbo.ProductSales
        WHERE SaleDate >= '20101201' AND SaleDate < '20110101') - 1;

-- Share of sales from the top 10% of customers, December 2010 to November 2011
WITH c AS (
    SELECT CustomerID, SUM(Amount) AS v FROM dbo.ProductSales
    WHERE CustomerID IS NOT NULL AND SaleDate >= '20101201' AND SaleDate < '20111201'
    GROUP BY CustomerID HAVING MAX(Amount) > 0
), r AS (
    SELECT v, ROW_NUMBER() OVER (ORDER BY v DESC) AS n,
           COUNT(*) OVER () AS k FROM c
)
SELECT SUM(CASE WHEN n <= ROUND(k * 0.1, 0) THEN v END) / SUM(v) FROM r;

-- Share of sales without a customer number, December 2010 to November 2011
SELECT SUM(CASE WHEN CustomerID IS NULL THEN Amount END)
     / SUM(Amount)
FROM dbo.ProductSales
WHERE SaleDate >= '20101201' AND SaleDate < '20111201';

-- The largest order in the file, cancelled 12 minutes later
SELECT SUM(Amount) FROM dbo.ProductSales WHERE InvoiceNo = '581483';

-- Minutes between that order and its cancellation
SELECT DATEDIFF(minute,
         (SELECT MIN(InvoiceDate) FROM dbo.ShopFile WHERE InvoiceNo = '581483'),
         (SELECT MIN(InvoiceDate) FROM dbo.ShopFile WHERE InvoiceNo = 'C581484'));

-- Every row of the file added up
SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile;

-- How far above the checked sales that plain sum is
SELECT (SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile)
     / (SELECT SUM(Amount) FROM dbo.ProductSales) - 1;

-- Rows that are in both sheets
SELECT COUNT(*) FROM dbo.ShopRows WHERE Kind = 'In both sheets';

-- Value of the rows that are in both sheets
SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'In both sheets';

-- Repeated rows removed
SELECT COUNT(*) FROM dbo.ShopRows WHERE Kind = 'Repeated row';

-- Value of the repeated rows
SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'Repeated row';

-- An order typed wrong on 10 June 2011, and taken back three minutes later
SELECT SUM(Quantity * UnitPrice) FROM dbo.ShopFile
WHERE InvoiceNo = '556444';

-- Manual entries that name no product, without the one for the order typed wrong
SELECT SUM(Amount) FROM dbo.ShopRows
WHERE Kind = 'Other'
  AND (StockCode = 'M' OR InvoiceNo = '556444');

-- Postage charged to customers
SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'Postage';

-- Amazon fees stored as sales
SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'Amazon fee';

-- Bad debt, manual entries, bank charges, samples and other rows
SELECT SUM(Amount) FROM dbo.ShopRows WHERE Kind = 'Other';

-- Product sales after cancelled orders, December 2009 to 9 December 2011
SELECT SUM(Amount) FROM dbo.ProductSales;
