-- Every line must say PASS before the report is shown to anyone.
-- 06_break.sql damages the data on purpose and proves that each check can fail.
CREATE OR ALTER VIEW dbo.HotelChecks AS
WITH checks AS (
    SELECT 1 AS n, 'Rows loaded, against rows in the file' AS CheckName,
           119390.00 AS Expected, CONVERT(decimal(18,2), COUNT(*)) AS Actual FROM dbo.HotelBooking
    UNION ALL
    SELECT 2, 'Resort hotel rows, against the published paper',
           40060, COUNT(*) FROM dbo.HotelBooking WHERE Hotel = 'Resort Hotel'
    UNION ALL
    SELECT 3, 'City hotel rows, against the published paper',
           79330, COUNT(*) FROM dbo.HotelBooking WHERE Hotel = 'City Hotel'
    UNION ALL
    SELECT 4, 'Stayed + cancelled + no-show, against all booked value',
           (SELECT SUM(BookedValue) FROM dbo.Booking),
           SUM(BookedValue) FROM dbo.Booking WHERE Status IN ('Check-Out', 'Canceled', 'No-Show')
    UNION ALL
    SELECT 5, 'Revenue by night, against revenue by arrival date',
           (SELECT SUM(StayedValue) FROM dbo.Booking),
           SUM(Revenue) FROM dbo.StayNight
    UNION ALL
    SELECT 6, 'Night rows, against the nights on each stay',
           (SELECT SUM(Nights) FROM dbo.HotelBooking WHERE Status = 'Check-Out'),
           COUNT(*) FROM dbo.StayNight
    UNION ALL
    SELECT 7, 'Cancellations dated after the arrival date',
           0, COUNT(*) FROM dbo.Booking WHERE NoticeDays < 0
    UNION ALL
    SELECT 8, 'Bookings without a hotel, channel or status',
           0, COUNT(*) FROM dbo.HotelBooking WHERE '' IN (Hotel, Channel, Status)
)
SELECT n, CheckName, Expected, Actual, Actual - Expected AS Gap,
       CASE WHEN Actual = Expected THEN 'PASS' ELSE 'FAIL' END AS Result
FROM checks;
GO

SELECT n, CheckName, Expected, Actual, Gap, Result
FROM dbo.HotelChecks
ORDER BY n;
