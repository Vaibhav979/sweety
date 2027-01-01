import { useEffect, useState } from 'react';
import { getReport, type ReportType } from './api';

type Report = {
  from: string;
  to: string;
  highest: number | null;
  lowest: number | null;
  average: number | null;
  count: number;
  readings?: { id: string; slot: string; value: number }[];
};

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

export default function ReportsDashboard({ revision = 0 }: { revision?: number }) {
  const [date, setDate] = useState(getToday);
  const [type, setType] = useState<ReportType>('daily');
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setReport(null);
    setError('');
    if (!date) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    getReport(type, date)
      .then(res => { if (active) setReport(res.data); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [date, type, revision]);

  const types: { id: ReportType; label: string }[] = [
    { id: 'daily', label: 'Daily' },
    { id: 'month-to-date', label: 'Month-to-date' },
    { id: 'monthly', label: 'Previous month' }
  ];
  const slotLabels: Record<string, string> = {
    MORNING_FASTING: 'Morning (fasting)',
    AFTER_BREAKFAST: 'After breakfast',
    AFTER_LUNCH: 'After lunch',
    AFTER_DINNER: 'After dinner'
  };

  return (
    <section className="panel reports-panel">
      <div className="panel-heading">
        <div><h2>Reports</h2><p className="muted">Your readings at a glance</p></div>
        <label className="date-control">
          <span>Report date</span>
          <input type="date" aria-label="Report date" value={date} max={getToday()}
            onChange={e => setDate(e.target.value)} />
        </label>
      </div>
      <div className="report-tabs" role="group" aria-label="Report type">
        {types.map(item => (
          <button key={item.id} type="button" className={type === item.id ? 'selected' : ''}
            aria-pressed={type === item.id} onClick={() => setType(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {!date && <p className="empty-state">Select a report date.</p>}
      {loading && <p className="empty-state" role="status">Loading report...</p>}
      {error && <p className="error-message" role="alert">{error}</p>}

      {report && <>
        <p className="report-range">{report.from === report.to ? report.from : `${report.from} to ${report.to}`}</p>
        {report.count === 0 ? (
          <div className="empty-state">No readings for this period yet.</div>
        ) : <>
          <dl className="metrics-grid">
            <div className="metric"><dt>Highest</dt><dd>{report.highest} <span>mg/dL</span></dd></div>
            <div className="metric"><dt>Lowest</dt><dd>{report.lowest} <span>mg/dL</span></dd></div>
            <div className="metric"><dt>Average</dt><dd>{report.average?.toFixed(1)} <span>mg/dL</span></dd></div>
            <div className="metric"><dt>Total readings</dt><dd>{report.count} <span>entries</span></dd></div>
          </dl>
          {type === 'daily' && report.readings && (
            <div className="daily-breakdown">
              <h3>Daily breakdown</h3>
              <ul>
                {report.readings.map(r => (
                  <li key={r.id}><span>{slotLabels[r.slot] ?? r.slot}</span><strong>{r.value} mg/dL</strong></li>
                ))}
              </ul>
            </div>
          )}
        </>}
      </>}
    </section>
  );
}
