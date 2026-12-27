CREATE OR ALTER VIEW dbo.ProductSales AS
WITH numbered AS (
    SELECT *,
           ROW_NUMBER() OVER (
               PARTITION BY InvoiceNo, StockCode, Description,
                            Quantity, InvoiceDate, UnitPrice,
                            CustomerID, Country
               ORDER BY InvoiceNo) AS CopyNo
    FROM dbo.OnlineRetail
)
SELECT InvoiceNo, StockCode, Description, CustomerID, Country,
       CAST(InvoiceDate AS date) AS SaleDate,
       Quantity,
       -- Amount is negative on cancelled orders
       Quantity * UnitPrice AS Amount
FROM numbered
-- 1. Drop repeated rows.
-- 2. Keep products only: no fees, postage,
--    bad debt or manual adjustments.
WHERE CopyNo = 1
  AND (StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%'
       OR StockCode LIKE 'DCGS%'
       OR StockCode LIKE 'gift%'
       OR StockCode LIKE 'PADS%');
GO

-- Every row of the file with the reason it is kept or left out.
CREATE OR ALTER VIEW dbo.RowKind AS
WITH numbered AS (
    SELECT *,
           ROW_NUMBER() OVER (
               PARTITION BY InvoiceNo, StockCode, Description,
                            Quantity, InvoiceDate, UnitPrice,
                            CustomerID, Country
               ORDER BY InvoiceNo) AS CopyNo
    FROM dbo.OnlineRetail
)
SELECT InvoiceNo, StockCode, InvoiceDate, Quantity * UnitPrice AS Amount,
       CASE WHEN CopyNo > 1 THEN 'Repeated row'
            WHEN StockCode IN ('POST', 'DOT', 'C2') THEN 'Postage'
            WHEN StockCode = 'AMAZONFEE' THEN 'Amazon fee'
            WHEN StockCode LIKE '[0-9][0-9][0-9][0-9][0-9]%'
              OR StockCode LIKE 'DCGS%'
              OR StockCode LIKE 'gift%'
              OR StockCode LIKE 'PADS%' THEN 'Product'
            ELSE 'Other' END AS Kind
FROM numbered;
GO
