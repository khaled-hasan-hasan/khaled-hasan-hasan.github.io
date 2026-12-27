-- The query behind each number on the page. Run 01 and 02 first.

-- Bookings in the file
SELECT COUNT(*) FROM dbo.HotelBooking;

-- Value of all bookings, both hotels
SELECT SUM(BookedValue) FROM dbo.Booking;

-- Value of the stays that happened
SELECT SUM(StayedValue) FROM dbo.Booking;

-- Booked value that never arrived
SELECT SUM(BookedValue) - SUM(StayedValue) FROM dbo.Booking;

-- Share of booked value that never arrived
SELECT 1 - SUM(StayedValue) / SUM(BookedValue) FROM dbo.Booking;

-- Resort hotel, whole period: arrival date minus night slept
SELECT (SELECT SUM(StayedValue) FROM dbo.Booking WHERE Hotel = 'Resort Hotel')
     - (SELECT SUM(Revenue) FROM dbo.StayNight WHERE Hotel = 'Resort Hotel');

-- Resort hotel, January 2016, by arrival date
SELECT SUM(StayedValue)
FROM dbo.Booking
WHERE Hotel = 'Resort Hotel'
  AND ArrivalDate >= '20160101' AND ArrivalDate < '20160201';

-- Resort hotel, January 2016, by night slept
SELECT SUM(Revenue)
FROM dbo.StayNight
WHERE Hotel = 'Resort Hotel'
  AND NightDate >= '20160101' AND NightDate < '20160201';

-- Resort hotel, January 2016: night slept minus arrival date
SELECT (SELECT SUM(Revenue) FROM dbo.StayNight
        WHERE Hotel = 'Resort Hotel'
          AND NightDate >= '20160101' AND NightDate < '20160201')
     - (SELECT SUM(StayedValue) FROM dbo.Booking
        WHERE Hotel = 'Resort Hotel'
          AND ArrivalDate >= '20160101' AND ArrivalDate < '20160201');

-- How far short the arrival report is, January 2016
SELECT 1 - (SELECT SUM(StayedValue) FROM dbo.Booking
            WHERE Hotel = 'Resort Hotel'
              AND ArrivalDate >= '20160101' AND ArrivalDate < '20160201')
         / (SELECT SUM(Revenue) FROM dbo.StayNight
            WHERE Hotel = 'Resort Hotel'
              AND NightDate >= '20160101' AND NightDate < '20160201');

-- Resort hotel, December 2015: arrival date minus night slept
SELECT (SELECT SUM(StayedValue) FROM dbo.Booking
        WHERE Hotel = 'Resort Hotel'
          AND ArrivalDate >= '20151201' AND ArrivalDate < '20160101')
     - (SELECT SUM(Revenue) FROM dbo.StayNight
        WHERE Hotel = 'Resort Hotel'
          AND NightDate >= '20151201' AND NightDate < '20160101');

-- Value cancelled with a week or less to go
SELECT SUM(BookedValue) FROM dbo.Booking WHERE NoticeDays <= 7;

-- Bookings marked non-refundable
SELECT COUNT(*) FROM dbo.Booking WHERE DepositType = 'Non Refund';

-- Share of non-refundable bookings that were cancelled
SELECT AVG(CASE WHEN Status = 'Canceled' OR Status = 'No-Show'
                THEN 1.0 ELSE 0 END)
FROM dbo.Booking
WHERE DepositType = 'Non Refund';

-- City hotel, groups: share of booked value that stayed
SELECT SUM(StayedValue) / SUM(BookedValue)
FROM dbo.Booking
WHERE Hotel = 'City Hotel' AND Channel = 'Groups';

-- City hotel, direct bookings: share of booked value that stayed
SELECT SUM(StayedValue) / SUM(BookedValue)
FROM dbo.Booking
WHERE Hotel = 'City Hotel' AND Channel = 'Direct';

-- Resort hotel, August: plain average of the rate column
SELECT AVG(DailyRate)
FROM dbo.Booking
WHERE Hotel = 'Resort Hotel' AND MONTH(ArrivalDate) = 8;

-- Resort hotel, August: revenue divided by nights slept
SELECT SUM(StayedValue) / SUM(Nights)
FROM dbo.Booking
WHERE Hotel = 'Resort Hotel' AND MONTH(ArrivalDate) = 8
  AND Status = 'Check-Out';

-- Nights slept, both hotels
SELECT COUNT(*) FROM dbo.StayNight;

-- Rows that are an exact copy of an earlier row
SELECT COUNT(*) - (SELECT COUNT(*) FROM (
    SELECT DISTINCT * FROM dbo.HotelBooking_raw) AS d)
FROM dbo.HotelBooking_raw;

-- Highest daily rate in the file, on a cancelled booking
SELECT MAX(DailyRate) FROM dbo.Booking WHERE Status = 'Canceled';
