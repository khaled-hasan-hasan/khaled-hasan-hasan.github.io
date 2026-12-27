-- Loads the Online Retail file into SQL Server.
-- Source: Daqing Chen, UCI Machine Learning Repository, 2015, CC BY 4.0
--         https://archive.ics.uci.edu/dataset/352/online+retail
-- Put the CSV in a folder SQL Server can read and change the path below.

DROP TABLE IF EXISTS dbo.OnlineRetail_raw;
CREATE TABLE dbo.OnlineRetail_raw (
    InvoiceNo   varchar(20),
    StockCode   varchar(20),
    Description varchar(200),
    Quantity    varchar(20),
    InvoiceDate varchar(30),
    UnitPrice   varchar(30),
    CustomerID  varchar(20),
    Country     varchar(60)
);

BULK INSERT dbo.OnlineRetail_raw
FROM '/data/online-retail-dataset.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDQUOTE = '"', ROWTERMINATOR = '0x0a', TABLOCK);

DROP TABLE IF EXISTS dbo.OnlineRetail;
CREATE TABLE dbo.OnlineRetail (
    InvoiceNo   varchar(20)   NOT NULL,
    StockCode   varchar(20)   NOT NULL,
    Description varchar(200)  NULL,
    Quantity    int           NOT NULL,
    InvoiceDate datetime2(0)  NOT NULL,
    UnitPrice   decimal(18,4) NOT NULL,
    CustomerID  int           NULL,
    Country     varchar(60)   NOT NULL
);

-- CONVERT, not TRY_CONVERT: a bad value must stop the load, not turn into NULL.
INSERT dbo.OnlineRetail WITH (TABLOCK)
SELECT InvoiceNo,
       StockCode,
       NULLIF(Description, ''),
       CONVERT(int, Quantity),
       CONVERT(datetime2(0), InvoiceDate, 101),
       CONVERT(decimal(18,4), CONVERT(float, UnitPrice)),
       CONVERT(int, CONVERT(float, NULLIF(CustomerID, ''))),
       Country
FROM dbo.OnlineRetail_raw;

SELECT COUNT(*) AS RowsLoaded FROM dbo.OnlineRetail;
