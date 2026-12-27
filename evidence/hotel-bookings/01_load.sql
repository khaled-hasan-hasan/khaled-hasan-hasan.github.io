-- Loads the hotel bookings file into SQL Server.
-- Source: Antonio, de Almeida and Nunes, "Hotel booking demand datasets",
--         Data in Brief 22 (2019), CC BY 4.0, https://doi.org/10.1016/j.dib.2018.11.126
-- File:   https://github.com/rfordatascience/tidytuesday/tree/main/data/2020/2020-02-11
-- Put hotels.csv in a folder SQL Server can read and change the path below.

DROP TABLE IF EXISTS dbo.HotelBooking_raw;
CREATE TABLE dbo.HotelBooking_raw (
    hotel varchar(30), is_canceled varchar(5), lead_time varchar(10),
    arrival_date_year varchar(5), arrival_date_month varchar(12),
    arrival_date_week_number varchar(5), arrival_date_day_of_month varchar(5),
    stays_in_weekend_nights varchar(5), stays_in_week_nights varchar(5),
    adults varchar(5), children varchar(5), babies varchar(5), meal varchar(12),
    country varchar(5), market_segment varchar(20), distribution_channel varchar(20),
    is_repeated_guest varchar(5), previous_cancellations varchar(5),
    previous_bookings_not_canceled varchar(5), reserved_room_type varchar(5),
    assigned_room_type varchar(5), booking_changes varchar(5), deposit_type varchar(20),
    agent varchar(10), company varchar(10), days_in_waiting_list varchar(5),
    customer_type varchar(20), adr varchar(12), required_car_parking_spaces varchar(5),
    total_of_special_requests varchar(5), reservation_status varchar(12),
    reservation_status_date varchar(12)
);

BULK INSERT dbo.HotelBooking_raw
FROM '/data/hotels.csv'
WITH (FORMAT = 'CSV', FIRSTROW = 2, ROWTERMINATOR = '0x0a', TABLOCK);

-- The file has no booking number, so BookingKey is only a row label.
DROP TABLE IF EXISTS dbo.HotelBooking;
CREATE TABLE dbo.HotelBooking (
    BookingKey  int IDENTITY PRIMARY KEY,
    Hotel       varchar(30)   NOT NULL,
    Channel     varchar(20)   NOT NULL,
    ArrivalDate date          NOT NULL,
    Nights      int           NOT NULL,
    DailyRate   decimal(12,4) NOT NULL,
    Status      varchar(12)   NOT NULL,
    StatusDate  date          NOT NULL,
    LeadDays    int           NOT NULL,
    DepositType varchar(20)   NOT NULL,
    Country     varchar(5)    NULL
);

-- CONVERT, not TRY_CONVERT: a bad value must stop the load, not turn into NULL.
INSERT dbo.HotelBooking WITH (TABLOCK)
    (Hotel, Channel, ArrivalDate, Nights, DailyRate, Status, StatusDate, LeadDays, DepositType, Country)
SELECT hotel,
       market_segment,
       CONVERT(date, CONCAT(arrival_date_day_of_month, ' ', arrival_date_month, ' ', arrival_date_year), 106),
       CONVERT(int, stays_in_weekend_nights) + CONVERT(int, stays_in_week_nights),
       CONVERT(decimal(12,4), CONVERT(float, adr)),
       reservation_status,
       CONVERT(date, reservation_status_date, 23),
       CONVERT(int, lead_time),
       deposit_type,
       NULLIF(country, 'NULL')
FROM dbo.HotelBooking_raw;

SELECT COUNT(*) AS RowsLoaded FROM dbo.HotelBooking;
