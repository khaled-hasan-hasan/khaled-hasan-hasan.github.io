-- Loads San Francisco's budget and spending tables into SQL Server.
-- download.sh gets the two large files from the city's open data site.
-- The two small files hold totals typed from the city's own documents:
--   ordinance_2023-24.csv      Budget and Appropriation Ordinance No. 144-23, PDF pages 14 and 15
--   police_overtime_audit.csv  Performance audit of police overtime, December 2024, Exhibit i.2, PDF page 17
-- Put all four files in a folder SQL Server can read and change the paths below.

DROP TABLE IF EXISTS dbo.CityBudget_raw, dbo.CitySpending_raw;
CREATE TABLE dbo.CityBudget_raw (
    fiscal_year varchar(4), revenue_or_spending varchar(10), department_code varchar(5),
    department varchar(40), fund_type varchar(40), fund varchar(40), fund_category varchar(50),
    character_code varchar(25), character varchar(40), object varchar(40), sub_object varchar(40),
    budget varchar(20)
);
CREATE TABLE dbo.CitySpending_raw (
    fiscal_year varchar(4), revenue_or_spending varchar(10), department_code varchar(5),
    department varchar(40), fund_type varchar(40), fund varchar(40), fund_category varchar(50),
    character_code varchar(25), character varchar(40), object varchar(40), sub_object varchar(40),
    related_govt_units varchar(5), amount varchar(20)
);

BULK INSERT dbo.CityBudget_raw   FROM '/data/sf_budget.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, ROWTERMINATOR = '0x0a', TABLOCK);
BULK INSERT dbo.CitySpending_raw FROM '/data/sf_actual.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, ROWTERMINATOR = '0x0a', TABLOCK);

-- One table for each file. FiscalYear 2024 means July 2023 to June 2024.
DROP TABLE IF EXISTS dbo.CityBudget, dbo.CitySpending;
SELECT CONVERT(smallint, fiscal_year) AS FiscalYear, revenue_or_spending AS Side,
       department_code AS DeptCode, department AS Dept, fund_type AS FundType, fund AS Fund,
       fund_category AS FundCategory, character AS Kind, object AS Item, sub_object AS SubItem,
       CONVERT(decimal(18,2), budget) AS Amount
INTO dbo.CityBudget
FROM dbo.CityBudget_raw;

SELECT CONVERT(smallint, fiscal_year) AS FiscalYear, revenue_or_spending AS Side,
       department_code AS DeptCode, department AS Dept, fund_type AS FundType, fund AS Fund,
       fund_category AS FundCategory, character AS Kind, object AS Item, sub_object AS SubItem,
       related_govt_units AS HeldForOthers,
       CONVERT(decimal(18,2), amount) AS Amount
INTO dbo.CitySpending
FROM dbo.CitySpending_raw;

-- The published totals to compare with
DROP TABLE IF EXISTS dbo.CityOrdinance, dbo.CityOvertimeAudit;
CREATE TABLE dbo.CityOrdinance (
    DeptCode varchar(5) NOT NULL, Dept varchar(60) NOT NULL,
    PdfPage int NOT NULL, Published decimal(18,2) NOT NULL
);
CREATE TABLE dbo.CityOvertimeAudit (
    FiscalYear smallint NOT NULL, FundGroup varchar(40) NOT NULL, Published decimal(18,2) NOT NULL
);
BULK INSERT dbo.CityOrdinance     FROM '/data/ordinance_2023-24.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, ROWTERMINATOR = '0x0a');
BULK INSERT dbo.CityOvertimeAudit FROM '/data/police_overtime_audit.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, ROWTERMINATOR = '0x0a');

SELECT (SELECT COUNT(*) FROM dbo.CityBudget)        AS BudgetRows,
       (SELECT COUNT(*) FROM dbo.CitySpending)      AS SpendingRows,
       (SELECT COUNT(*) FROM dbo.CityOrdinance)     AS OrdinanceLines,
       (SELECT COUNT(*) FROM dbo.CityOvertimeAudit) AS AuditFigures;
