-- Loads both sheets of the Online Retail II file into SQL Server.
-- Source: Daqing Chen, UCI Machine Learning Repository, 2019, CC BY 4.0
--         https://archive.ics.uci.edu/dataset/502/online+retail+ii
-- Run 00_sheets.py first. Put the two CSV files in a folder SQL Server can read and change the paths below.

DROP TABLE IF EXISTS dbo.Shop_raw;
CREATE TABLE dbo.Shop_raw (
    InvoiceNo   varchar(20),
    StockCode   varchar(20),
    Description varchar(200),
    Quantity    varchar(20),
    InvoiceDate varchar(30),
    UnitPrice   varchar(30),
    CustomerID  varchar(20),
    Country     varchar(60)
);

DROP TABLE IF EXISTS dbo.ShopFile;
CREATE TABLE dbo.ShopFile (
    Sheet       varchar(20)   NOT NULL,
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
BULK INSERT dbo.Shop_raw FROM '/data/year-2009-2010.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDQUOTE = '"', ROWTERMINATOR = '0x0a', TABLOCK);

INSERT dbo.ShopFile WITH (TABLOCK)
SELECT 'Year 2009-2010', InvoiceNo, StockCode, NULLIF(Description, ''), CONVERT(int, Quantity),
       CONVERT(datetime2(0), InvoiceDate, 120), CONVERT(decimal(18,4), CONVERT(float, UnitPrice)),
       CONVERT(int, NULLIF(CustomerID, '')), Country
FROM dbo.Shop_raw;

TRUNCATE TABLE dbo.Shop_raw;
BULK INSERT dbo.Shop_raw FROM '/data/year-2010-2011.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDQUOTE = '"', ROWTERMINATOR = '0x0a', TABLOCK);

INSERT dbo.ShopFile WITH (TABLOCK)
SELECT 'Year 2010-2011', InvoiceNo, StockCode, NULLIF(Description, ''), CONVERT(int, Quantity),
       CONVERT(datetime2(0), InvoiceDate, 120), CONVERT(decimal(18,4), CONVERT(float, UnitPrice)),
       CONVERT(int, NULLIF(CustomerID, '')), Country
FROM dbo.Shop_raw;

-- The file has no product groups. These come from groups.py, which reads the product names.
DROP TABLE IF EXISTS dbo.ProductGroup;
CREATE TABLE dbo.ProductGroup (
    StockCode    varchar(20)  NOT NULL PRIMARY KEY,
    Name         varchar(200) NULL,
    ProductGroup varchar(40)  NOT NULL
);
BULK INSERT dbo.ProductGroup FROM '/data/product_groups.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDQUOTE = '"', ROWTERMINATOR = '0x0a');

SELECT Sheet, COUNT(*) AS RowsLoaded, MIN(InvoiceDate) AS FirstSale, MAX(InvoiceDate) AS LastSale
FROM dbo.ShopFile GROUP BY Sheet;
