-- The query behind each number on the page. Run 01 and 02 first.

-- Rows in the file
SELECT COUNT(*) FROM dbo.OnlineRetail;

-- Plain sum of the table
SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail;

-- Product sales after cancelled orders
SELECT SUM(Amount) FROM dbo.ProductSales;

-- Gap between the plain sum and the checked figure
SELECT ABS((SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail)
         / (SELECT SUM(Amount) FROM dbo.ProductSales) - 1);

-- June 2011: how far the plain sum is too low
SELECT (SELECT SUM(Amount) FROM dbo.ProductSales
        WHERE SaleDate >= '20110601' AND SaleDate < '20110701')
     - (SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail
        WHERE InvoiceDate >= '20110601' AND InvoiceDate < '20110701');

-- November 2011: how far the plain sum is too high
SELECT (SELECT SUM(Quantity * UnitPrice) FROM dbo.OnlineRetail
        WHERE InvoiceDate >= '20111101' AND InvoiceDate < '20111201')
     - (SELECT SUM(Amount) FROM dbo.ProductSales
        WHERE SaleDate >= '20111101' AND SaleDate < '20111201');

-- The largest order, cancelled 12 minutes later
SELECT SUM(Amount) FROM dbo.ProductSales WHERE InvoiceNo = '581483';

-- Minutes between that order and its cancellation
SELECT DATEDIFF(minute,
         (SELECT MIN(InvoiceDate) FROM dbo.OnlineRetail WHERE InvoiceNo = '581483'),
         (SELECT MIN(InvoiceDate) FROM dbo.OnlineRetail WHERE InvoiceNo = 'C581484'));

-- Orders with at least one sale
SELECT COUNT(DISTINCT InvoiceNo) FROM dbo.ProductSales WHERE Amount > 0;

-- Cancelled share of everything sold
SELECT -SUM(CASE WHEN Amount < 0 THEN Amount END)
      / SUM(CASE WHEN Amount > 0 THEN Amount END)
FROM dbo.ProductSales;

-- Share of sales from the top 10% of customers
WITH c AS (
    SELECT CustomerID, SUM(Amount) AS v FROM dbo.ProductSales
    WHERE CustomerID IS NOT NULL GROUP BY CustomerID
), r AS (
    SELECT v, ROW_NUMBER() OVER (ORDER BY v DESC) AS n,
           COUNT(*) OVER () AS k FROM c
)
SELECT SUM(CASE WHEN n <= ROUND(k * 0.1, 0) THEN v END) / SUM(v) FROM r;

-- Customers with a customer number who bought
SELECT COUNT(DISTINCT CustomerID) FROM dbo.ProductSales WHERE Amount > 0;

-- Customers who ordered more than once
SELECT COUNT(*) FROM (
    SELECT CustomerID FROM dbo.ProductSales
    WHERE Amount > 0 AND CustomerID IS NOT NULL
    GROUP BY CustomerID
    HAVING COUNT(DISTINCT InvoiceNo) > 1) AS x;

-- Share of customers who ordered more than once
WITH c AS (
    SELECT COUNT(DISTINCT InvoiceNo) AS n FROM dbo.ProductSales
    WHERE Amount > 0 AND CustomerID IS NOT NULL
    GROUP BY CustomerID
)
SELECT AVG(CASE WHEN n > 1 THEN 1.0 ELSE 0 END) FROM c;

-- Share of net sales with no customer number
SELECT SUM(CASE WHEN CustomerID IS NULL THEN Amount END)
     / SUM(Amount)
FROM dbo.ProductSales;

-- Value of the repeated rows
SELECT SUM(Amount) FROM dbo.RowKind WHERE Kind = 'Repeated row';

-- Postage charged to customers
SELECT SUM(Amount) FROM dbo.RowKind WHERE Kind = 'Postage';

-- Amazon fees stored as sales
SELECT SUM(Amount) FROM dbo.RowKind WHERE Kind = 'Amazon fee';

-- Bad debt, manual entries, bank charges and other rows
SELECT SUM(Amount) FROM dbo.RowKind WHERE Kind = 'Other';

-- Repeated rows removed
SELECT COUNT(*) - (SELECT COUNT(*) FROM (
    SELECT DISTINCT * FROM dbo.OnlineRetail) AS d)
FROM dbo.OnlineRetail;
