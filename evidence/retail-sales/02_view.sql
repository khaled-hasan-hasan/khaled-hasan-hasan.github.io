-- Every row of the file with the reason it is kept or left out.
CREATE OR ALTER VIEW dbo.ShopRows AS
WITH numbered AS (
    SELECT *,
           ROW_NUMBER() OVER (
               PARTITION BY InvoiceNo, StockCode, Description,
                            Quantity, InvoiceDate, UnitPrice,
                            CustomerID, Country
               ORDER BY Sheet DESC) AS CopyNo
    FROM dbo.ShopFile
)
SELECT InvoiceNo, StockCode, Description, CustomerID, Country,
       InvoiceDate, CAST(InvoiceDate AS date) AS SaleDate,
       Quantity, UnitPrice,
       -- Amount is negative on cancelled orders
       Quantity * UnitPrice AS Amount,
       CASE
           -- 1 to 9 December 2010 is in both sheets of the file
           WHEN Sheet = 'Year 2009-2010'
            AND InvoiceDate >= '20101201' THEN 'In both sheets'
           WHEN CopyNo > 1 THEN 'Repeated row'
           -- Typed wrong: 60 boxes of 60 baskets, not one box.
           -- C556445 took it back three minutes later.
           WHEN InvoiceNo = '556444' THEN 'Other'
           -- Products start with five digits, plus five small
           -- families of codes
           WHEN StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%'
             OR StockCode LIKE 'DCGS%'
             OR StockCode LIKE 'gift[_]%'
             OR StockCode IN ('PADS', 'SP1002') THEN 'Product'
           WHEN StockCode IN ('POST', 'DOT', 'C2', 'C3')
             THEN 'Postage'
           WHEN StockCode = 'AMAZONFEE' THEN 'Amazon fee'
           ELSE 'Other'
       END AS Kind
FROM numbered;
GO

-- What counts as a sale. Every number in the report comes from here.
CREATE OR ALTER VIEW dbo.ProductSales AS
SELECT InvoiceNo, StockCode, Description, CustomerID, Country,
       InvoiceDate, SaleDate, Quantity, UnitPrice, Amount
FROM dbo.ShopRows
WHERE Kind = 'Product';
GO

-- The month in which each customer first bought something.
CREATE OR ALTER VIEW dbo.FirstOrder AS
SELECT CustomerID, MIN(DATETRUNC(month, SaleDate)) AS FirstMonth
FROM dbo.ProductSales
WHERE Amount > 0 AND CustomerID IS NOT NULL
GROUP BY CustomerID;
GO

-- What each order sold, before anything was cancelled.
CREATE OR ALTER VIEW dbo.OrderValue AS
SELECT InvoiceNo, SUM(Amount) AS OrderValue
FROM dbo.ProductSales
WHERE Amount > 0
GROUP BY InvoiceNo;
GO
