"""Second calculation of the hotel figures, written separately from the SQL.

Reads the original CSV and never touches the database:
    python check.py hotels.csv
"""
import json
import sys

import pandas as pd

d = pd.read_csv(sys.argv[1])
copies = d.duplicated().sum()
d["arrival"] = pd.to_datetime(
    d.arrival_date_day_of_month.astype(str) + " " + d.arrival_date_month + " " + d.arrival_date_year.astype(str),
    format="%d %B %Y",
)
d["status_day"] = pd.to_datetime(d.reservation_status_date)
d["nights"] = d.stays_in_weekend_nights + d.stays_in_week_nights
d["value"] = d.nights * d.adr

stay = d[d.reservation_status == "Check-Out"]
cancelled = d[d.reservation_status == "Canceled"]
resort, city = d[d.hotel == "Resort Hotel"], d[d.hotel == "City Hotel"]
resort_stay = stay[stay.hotel == "Resort Hotel"]


def by_arrival(year, month):
    x = resort_stay[(resort_stay.arrival.dt.year == year) & (resort_stay.arrival.dt.month == month)]
    return x.value.sum()


def by_night(year, month):
    """Overlap between each stay and the month, times the daily rate."""
    first = pd.Timestamp(year, month, 1)
    after = first + pd.offsets.MonthBegin(1)
    leave = resort_stay.arrival + pd.to_timedelta(resort_stay.nights, unit="D")
    overlap = (leave.clip(upper=after) - resort_stay.arrival.clip(lower=first)).dt.days.clip(lower=0)
    return (overlap * resort_stay.adr).sum()


# Every month that has a night in it, added up one by one
months = pd.period_range(resort_stay.arrival.min(), resort_stay.arrival.max() + pd.Timedelta(days=80), freq="M")
all_nights = sum(by_night(m.year, m.month) for m in months)


def kept(hotel, channel):
    x = hotel[hotel.market_segment == channel]
    return x[x.reservation_status == "Check-Out"].value.sum() / x.value.sum()


notice = (cancelled.arrival - cancelled.status_day).dt.days
non_refund = d[d.deposit_type == "Non Refund"]
august = resort[resort.arrival.dt.month == 8]
august_stay = august[august.reservation_status == "Check-Out"]

print(json.dumps({
    "h-rows": len(d),
    "h-booked": d.value.sum(),
    "h-stayed": stay.value.sum(),
    "h-lost": d.value.sum() - stay.value.sum(),
    "h-lostpct": 1 - stay.value.sum() / d.value.sum(),
    "h-totgap": resort_stay.value.sum() - all_nights,
    "h-janarr": by_arrival(2016, 1),
    "h-jannight": by_night(2016, 1),
    "h-jangap": by_night(2016, 1) - by_arrival(2016, 1),
    "h-janpct": 1 - by_arrival(2016, 1) / by_night(2016, 1),
    "h-decgap": by_arrival(2015, 12) - by_night(2015, 12),
    "h-last7": cancelled[notice <= 7].value.sum(),
    "h-nonref": len(non_refund),
    "h-nonrefpct": non_refund.is_canceled.mean(),
    "h-groupkeep": kept(city, "Groups"),
    "h-directkeep": kept(city, "Direct"),
    "h-augnaive": august.adr.mean(),
    "h-augrate": august_stay.value.sum() / august_stay.nights.sum(),
    "h-nights": int(stay.nights.sum()),
    "h-copies": int(copies),
    "h-maxrate": cancelled.adr.max(),
}, default=float, indent=1))
