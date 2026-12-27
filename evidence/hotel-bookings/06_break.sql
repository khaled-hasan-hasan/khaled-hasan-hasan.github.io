-- Can the checks fail? Each test below damages the data or a view, runs every check,
-- notes which ones failed and undoes the damage. Run 01, 02 and 03 first.
SET NOCOUNT ON;
DECLARE @caught table (Test int, Damage varchar(80), CheckNo int);
DECLARE @view nvarchar(max);

-- 1. One resort booking deleted
BEGIN TRANSACTION;
DELETE TOP (1) FROM dbo.HotelBooking WHERE Hotel = 'Resort Hotel';
INSERT @caught SELECT 1, 'One resort booking deleted', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 2. One city booking deleted
BEGIN TRANSACTION;
DELETE TOP (1) FROM dbo.HotelBooking WHERE Hotel = 'City Hotel';
INSERT @caught SELECT 2, 'One city booking deleted', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 3. A status the report has never seen
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.HotelBooking SET Status = 'Pending'
WHERE Status = 'Canceled' AND Nights > 0 AND DailyRate > 0;
INSERT @caught SELECT 3, 'A status the report has never seen', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 4. The day of departure counted as a night
BEGIN TRANSACTION;
SET @view = REPLACE(OBJECT_DEFINITION(OBJECT_ID('dbo.StayNight')), 'CREATE   VIEW', 'ALTER VIEW');
SET @view = REPLACE(@view, 'b.Nights - 1', 'b.Nights');
EXEC (@view);
INSERT @caught SELECT 4, 'The day of departure counted as a night', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 5. One cancellation dated after the arrival
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.HotelBooking SET StatusDate = DATEADD(day, 1, ArrivalDate)
WHERE Status = 'Canceled';
INSERT @caught SELECT 5, 'One cancellation dated after the arrival', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

-- 6. One booking without a channel
BEGIN TRANSACTION;
UPDATE TOP (1) dbo.HotelBooking SET Channel = '';
INSERT @caught SELECT 6, 'One booking without a channel', n FROM dbo.HotelChecks WHERE Result = 'FAIL';
ROLLBACK;

SELECT Test, Damage, STRING_AGG(CheckNo, ', ') WITHIN GROUP (ORDER BY CheckNo) AS FailedChecks
FROM @caught GROUP BY Test, Damage ORDER BY Test;

-- Checks that no test could break. This must return no rows.
SELECT n, CheckName FROM dbo.HotelChecks WHERE n NOT IN (SELECT CheckNo FROM @caught);

-- The damage is gone: every check passes again. This must return no rows either.
SELECT n, CheckName FROM dbo.HotelChecks WHERE Result = 'FAIL';
