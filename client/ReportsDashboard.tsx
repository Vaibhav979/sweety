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

  return (
    <section>
      <h2>Reports</h2>
      <label>Report date
        <input type="date" value={date} max={getToday()}
          onChange={e => setDate(e.target.value)} />
      </label>
      <label>Report type
        <select value={type} onChange={e => setType(e.target.value as ReportType)}>
          <option value="daily">Daily</option>
          <option value="month-to-date">Month-to-date</option>
          <option value="monthly">Previous month</option>
        </select>
      </label>

      {!date && <p>Select a report date.</p>}
      {loading && <p>Loading report...</p>}
      {error && <p role="alert">{error}</p>}

      {report && <>
        <p>{report.from} to {report.to}</p>
        {report.count === 0 ? (
          <p>No readings for this period yet.</p>
        ) : <>
          <p>Highest: {report.highest} mg/dl</p>
          <p>Lowest: {report.lowest} mg/dl</p>
          <p>Average: {report.average?.toFixed(1)} mg/dl</p>
          <p>Total readings: {report.count}</p>
          {type === 'daily' && report.readings?.map(r => (
            <p key={r.id}>
              {r.slot.replaceAll('_', ' ')}: {r.value} mg/dl
            </p>
          ))}
        </>}
      </>}
    </section>
  );
}
