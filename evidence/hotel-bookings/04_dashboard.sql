-- The four tables behind the web dashboard. Each is a plain GROUP BY on the views.
SET NOCOUNT ON;

-- 1. Booked money by what became of it
SELECT 'fate' AS t, Hotel, CONVERT(char(7), ArrivalDate, 126) AS ArrivalMonth, Channel, Status,
       COUNT(*) AS Bookings, SUM(Nights) AS Nights, SUM(BookedValue) AS Value
FROM dbo.Booking
GROUP BY Hotel, CONVERT(char(7), ArrivalDate, 126), Channel, Status;

-- 2. Revenue by the night it was earned
SELECT 'night' AS t, Hotel, CONVERT(char(7), NightDate, 126) AS NightMonth, Channel,
       COUNT(*) AS Nights, SUM(Revenue) AS Revenue
FROM dbo.StayNight
GROUP BY Hotel, CONVERT(char(7), NightDate, 126), Channel;

-- 3. How much notice cancelled guests gave
SELECT 'notice' AS t, Hotel, CONVERT(char(7), ArrivalDate, 126) AS ArrivalMonth, Channel,
       CASE WHEN NoticeDays <= 3 THEN 0 WHEN NoticeDays <= 7 THEN 1 WHEN NoticeDays <= 14 THEN 2
            WHEN NoticeDays <= 30 THEN 3 WHEN NoticeDays <= 60 THEN 4 ELSE 5 END AS NoticeBand,
       COUNT(*) AS Bookings, SUM(BookedValue) AS Value
FROM dbo.Booking
WHERE Status = 'Canceled'
GROUP BY Hotel, CONVERT(char(7), ArrivalDate, 126), Channel,
       CASE WHEN NoticeDays <= 3 THEN 0 WHEN NoticeDays <= 7 THEN 1 WHEN NoticeDays <= 14 THEN 2
            WHEN NoticeDays <= 30 THEN 3 WHEN NoticeDays <= 60 THEN 4 ELSE 5 END;

-- 4. Rooms occupied on each night
SELECT 'day' AS t, Hotel, NightDate, COUNT(*) AS Rooms, SUM(Revenue) AS Revenue
FROM dbo.StayNight
GROUP BY Hotel, NightDate;
