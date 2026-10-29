import React, { useEffect, useState } from 'react';
import { fetchStatisticsReport } from '../../api/reports';
import './StatisticsReport.css';

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatReportDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

function validateReport(report) {
  const requiredSummaryFields = [
    'bookings',
    'guests',
    'average_party_size',
    'pending',
    'confirmed',
    'completed',
    'cancelled',
    'paid_booking_fees',
    'platform_fees_accrued',
    'platform_fees_total',
    'platform_fee_paid',
    'platform_fee_due',
    'reviews',
    'average_rating',
  ];
  const hasAllSummaryFields = requiredSummaryFields.every(
    (field) => Number.isFinite(report?.summary?.[field]),
  );
  if (!hasAllSummaryFields || !Array.isArray(report?.daily) || !Array.isArray(report?.by_restaurant)) {
    throw new Error('Report data is incomplete. Restart the backend API, then generate the report again.');
  }
  const { summary } = report;
  const dailyBookings = report.daily.reduce((total, row) => total + row.bookings, 0);
  const dailyGuests = report.daily.reduce((total, row) => total + row.guests, 0);
  const restaurantBookings = report.by_restaurant.reduce((total, row) => total + row.bookings, 0);
  const restaurantGuests = report.by_restaurant.reduce((total, row) => total + row.guests, 0);
  if (
    dailyBookings !== summary.bookings
    || dailyGuests !== summary.guests
    || restaurantBookings !== summary.bookings
    || restaurantGuests !== summary.guests
    || summary.platform_fees_accrued > summary.platform_fees_total + 0.01
    || summary.platform_fee_due > summary.platform_fees_total + 0.01
  ) {
    throw new Error('Report totals do not reconcile. Restart the backend API, then generate the report again.');
  }
  return report;
}

function downloadCsv(report) {
  const { summary } = report;
  const rows = [
    ['Statistics report'],
    ['Period', report.period.start_date, report.period.end_date],
    [],
    ['Bookings and guests'],
    ['Metric', 'Value'],
    ['Bookings', summary.bookings],
    ['Guests', summary.guests],
    ['Average party size', summary.bookings > 0 ? summary.average_party_size : 'No bookings'],
    ['Pending bookings', summary.pending],
    ['Confirmed bookings', summary.confirmed],
    ['Completed bookings', summary.completed],
    ['Cancelled bookings', summary.cancelled],
    [],
    ['Platform billing'],
    ['Metric', 'Value'],
    ['Guest booking fees collected in period', summary.paid_booking_fees],
    ['Platform fees accrued in selected period', summary.platform_fees_accrued],
    ['Platform fees accrued, lifetime', summary.platform_fees_total],
    ['Successful platform payments, lifetime', summary.platform_fee_paid],
    ['Outstanding platform balance, lifetime', summary.platform_fee_due],
    [],
    ['Guest feedback'],
    ['Metric', 'Value'],
    ['Reviews', summary.reviews],
    ['Average rating', summary.reviews > 0 ? summary.average_rating : 'No reviews'],
    [],
    ['Daily statistics'],
    ['Date', 'Bookings', 'Guests'],
    ...report.daily.map((row) => [row.date, row.bookings, row.guests]),
    [],
    ['Restaurant statistics'],
    ['Restaurant', 'Bookings', 'Guests', 'Platform fees in period', 'Reviews', 'Average rating'],
    ...report.by_restaurant.map((row) => [
      row.restaurant_name, row.bookings, row.guests, row.platform_fees_accrued,
      row.reviews, row.average_rating,
    ]),
  ];
  const content = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `bookabite-report-${report.period.start_date}-to-${report.period.end_date}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function StatisticsReport({ restaurants = [], showRestaurantFilter = false }) {
  const today = localDate(new Date());
  const [startDate, setStartDate] = useState(localDate(new Date(Date.now() - 29 * 86400000)));
  const [endDate, setEndDate] = useState(today);
  const [restaurantId, setRestaurantId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportError, setReportError] = useState('');

  const loadReport = async () => {
    if (!startDate || !endDate || startDate > endDate) {
      setReport(null);
      setReportError('Choose a valid date range.');
      return;
    }
    setLoading(true);
    setReport(null);
    setReportError('');
    try {
      const result = await fetchStatisticsReport({ startDate, endDate, restaurantId });
      setReport(validateReport(result));
    } catch (error) {
      setReport(null);
      setReportError(error.message || 'Could not generate the statistics report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  // Load the initial report only; further requests are submitted explicitly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const metricGroups = report ? [
    {
      title: 'Bookings and guests',
      description: 'Counts include all booking statuses, including cancellations. Guest totals and average party size use those same bookings.',
      metrics: [
        ['Bookings', report.summary.bookings],
        ['Guests', report.summary.guests],
        ['Average party size', report.summary.bookings > 0
          ? Number(report.summary.average_party_size).toFixed(2)
          : 'No bookings'],
        ['Pending', report.summary.pending],
        ['Confirmed', report.summary.confirmed],
        ['Completed', report.summary.completed],
        ['Cancelled', report.summary.cancelled],
      ],
    },
    {
      title: 'Platform billing',
      description: 'Period fees follow booking dates. Lifetime balances sum each owner separately, so one owner’s credit never offsets another’s dues.',
      metrics: [
        ['Guest booking fees collected in period', formatCurrency(report.summary.paid_booking_fees)],
        ['Owner platform fees accrued in period', formatCurrency(report.summary.platform_fees_accrued)],
        ['Platform fees accrued, lifetime', formatCurrency(report.summary.platform_fees_total)],
        ['Successful platform payments, lifetime', formatCurrency(report.summary.platform_fee_paid)],
        ['Outstanding platform balance, lifetime', formatCurrency(report.summary.platform_fee_due)],
      ],
    },
    {
      title: 'Guest feedback',
      description: 'Reviews are counted by submission date within the selected period.',
      metrics: [
        ['Reviews', report.summary.reviews],
        ['Average rating', report.summary.reviews > 0
          ? `${Number(report.summary.average_rating).toFixed(2)} / 5`
          : 'No reviews'],
      ],
    },
  ] : [];

  return (
    <section className="bab-report">
      <form
        className="bab-report__filters"
        onSubmit={(event) => {
          event.preventDefault();
          loadReport();
        }}
      >
        <label>
          From
          <input type="date" value={startDate} max={endDate || today} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={endDate} min={startDate} max={today} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        {showRestaurantFilter && (
          <label>
            Restaurant
            <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)}>
              <option value="">All restaurants</option>
              {restaurants.map((restaurant) => (
                <option key={restaurant.restaurant_id} value={restaurant.restaurant_id}>
                  {restaurant.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="submit" className="bab-btn bab-btn--primary" disabled={loading}>
          {loading ? 'Generating...' : 'Generate report'}
        </button>
        <button
          type="button"
          className="bab-btn bab-btn--outline"
          onClick={() => report && downloadCsv(report)}
          disabled={!report || loading}
        >
          Download CSV
        </button>
      </form>

      {reportError && (
        <p className="bab-report__error" role="alert">{reportError}</p>
      )}
      {loading && <p className="bab-report__loading" role="status">Generating report…</p>}

      {report && (
        <>
          <div className="bab-report__metric-groups">
            {metricGroups.map((group) => (
              <section className="bab-report__metric-group" key={group.title}>
                <header>
                  <h3>{group.title}</h3>
                  <p>{group.description}</p>
                </header>
                <div className="bab-report__metrics">
                  {group.metrics.map(([label, value]) => (
                    <article className="bab-report__metric" key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="bab-report__tables">
            <section className="bab-report__table-section">
              <header>
                <h3>Daily activity</h3>
                <p>Dates without bookings are omitted here; the CSV includes every date in the selected period.</p>
              </header>
              <div className="bab-report__table-scroll">
                <table className="bab-report__table">
                  <thead><tr><th scope="col">Date</th><th scope="col">Bookings</th><th scope="col">Guests</th></tr></thead>
                <tbody>
                  {report.daily.filter((row) => row.bookings > 0).map((row) => (
                    <tr key={row.date}>
                      <td>{formatReportDate(row.date)}</td>
                      <td className="bab-report__number">{row.bookings}</td>
                      <td className="bab-report__number">{row.guests}</td>
                    </tr>
                  ))}
                  {report.daily.every((row) => row.bookings === 0) && (
                    <tr><td colSpan="3" className="bab-report__empty">No bookings in this period.</td></tr>
                  )}
                </tbody>
                </table>
              </div>
            </section>
            <section className="bab-report__table-section">
              <header>
                <h3>Restaurant breakdown</h3>
                <p>Platform fees shown here are for the selected booking dates.</p>
              </header>
              <div className="bab-report__table-scroll">
                <table className="bab-report__table bab-report__table--restaurants">
                  <thead>
                    <tr>
                      <th scope="col">Restaurant</th>
                      <th scope="col">Bookings</th>
                      <th scope="col">Guests</th>
                      <th scope="col">Platform fees in period</th>
                      <th scope="col">Reviews</th>
                      <th scope="col">Average rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.by_restaurant.map((row) => (
                      <tr key={row.restaurant_id}>
                        <td>{row.restaurant_name}</td>
                        <td className="bab-report__number">{row.bookings}</td>
                        <td className="bab-report__number">{row.guests}</td>
                        <td className="bab-report__number">{formatCurrency(row.platform_fees_accrued)}</td>
                        <td className="bab-report__number">{row.reviews}</td>
                        <td>
                          {row.reviews > 0
                            ? `${Number(row.average_rating).toFixed(2)} / 5`
                            : 'No reviews'}
                        </td>
                      </tr>
                    ))}
                    {report.by_restaurant.length === 0 && (
                      <tr><td colSpan="6" className="bab-report__empty">No restaurants found for this report.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
      {!report && !reportError && !loading && <p role="status">No report data is available.</p>}
    </section>
  );
}
