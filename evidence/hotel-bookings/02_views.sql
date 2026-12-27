-- One view per question, so every page of the report uses the same definition.

-- One row per booking. BookedValue is nights times the average daily rate.
CREATE OR ALTER VIEW dbo.Booking AS
SELECT BookingKey, Hotel, Channel, ArrivalDate, Nights, DailyRate, DepositType, LeadDays, Status,
       Nights * DailyRate AS BookedValue,
       CASE WHEN Status = 'Check-Out' THEN Nights * DailyRate ELSE 0 END AS StayedValue,
       -- Notice the hotel had, in days. Only cancelled bookings have it.
       CASE WHEN Status = 'Canceled' THEN DATEDIFF(day, StatusDate, ArrivalDate) END AS NoticeDays
FROM dbo.HotelBooking;
GO

-- One row per night slept. A stay from 30 December to 3 January gives
-- two nights to December and two to January.
-- GENERATE_SERIES needs SQL Server 2022 or later.
CREATE OR ALTER VIEW dbo.StayNight AS
SELECT b.BookingKey, b.Hotel, b.Channel,
       DATEADD(day, n.value, b.ArrivalDate) AS NightDate,
       b.DailyRate AS Revenue
FROM dbo.HotelBooking AS b
CROSS APPLY GENERATE_SERIES(0, b.Nights - 1) AS n
WHERE b.Status = 'Check-Out'
  AND b.Nights > 0;
GO
