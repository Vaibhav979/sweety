import { useState, useEffect, type FormEvent } from "react";
import {
  getReadings,
  createReading,
  updateReading,
  deleteReading,
} from "./api";

const slots = [
  { id: "MORNING_FASTING", label: "Morning (fasting)", icon: "☀" },
  { id: "AFTER_BREAKFAST", label: "After breakfast", icon: "☕" },
  { id: "AFTER_LUNCH", label: "After lunch", icon: "◉" },
  { id: "AFTER_DINNER", label: "After dinner", icon: "☾" },
];

type Reading = { id: string; slot: string; value: number };

export default function ReadingsDashboard({ onReadingChange }: { onReadingChange?: () => void }) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!date) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    setLoadFailed(false);

    getReadings(date)
      .then((res) => {
        if (active) setReadings(res.data);
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [date]);

  async function save(
    event: FormEvent<HTMLFormElement>,
    slot: string,
    reading?: Reading,
  ) {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get("value"));
    setBusy(true);
    setError("");

    try {
      if (reading) await updateReading(reading.id, value);
      else await createReading(date, slot, value);
      onReadingChange?.();
      setReadings((await getReadings(date)).data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this reading?")) return;
    setBusy(true);
    setError("");
    try {
      await deleteReading(id);
      onReadingChange?.();
      setReadings((await getReadings(date)).data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel readings-panel">
      <div className="panel-heading">
        <div>
          <h2>Your readings</h2>
          <p className="muted">{loading || loadFailed || !date ? "Daily glucose readings" : `${readings.length} of 4 recorded`}</p>
        </div>
        <label className="date-control">
          <span>Readings date</span>
          <input
            type="date"
            aria-label="Readings date"
            max={new Date().toISOString().slice(0, 10)}
            value={date}
            disabled={busy}
            onChange={(e) => {
              setReadings([]);
              setError("");
              setLoadFailed(false);
              setLoading(Boolean(e.target.value));
              setDate(e.target.value);
            }}
          />
        </label>
      </div>

      {error && <p className="error-message" role="alert">{error}</p>}
      {!date ? (
        <p className="empty-state">Select a date.</p>
      ) : loading ? (
        <p className="empty-state" role="status">Loading readings...</p>
      ) : loadFailed ? null : (
        <>
        <div className="reading-grid">
          {slots.map((slot) => {
            const reading = readings.find(r => r.slot === slot.id);
            return (
              <article className="reading-card" key={slot.id}>
                <h3><span className="slot-icon" aria-hidden="true">{slot.icon}</span>{slot.label}</h3>
                {!reading && <p className="reading-empty">No reading yet</p>}
                <form
                  className="reading-form"
                  key={`${date}-${reading?.id}-${reading?.value}`}
                  onSubmit={e => save(e, slot.id, reading)}
                >
                  <div className="reading-value">
                    <input
                      name="value"
                      aria-label={slot.label + " glucose value"}
                      type="number"
                      required
                      min={40}
                      max={600}
                      step={1}
                      defaultValue={reading?.value}
                      placeholder="—"
                      disabled={busy}
                    />
                    <span>mg/dL</span>
                  </div>
                  <div className="reading-actions">
                    <button className={reading ? "button secondary" : "button primary"} disabled={busy}>
                      {reading ? "Update" : "Add"}
                    </button>
                    {reading && (
                      <button className="button quiet" type="button" disabled={busy}
                        onClick={() => remove(reading.id)}>Delete</button>
                    )}
                  </div>
                </form>
              </article>
            );
          })}
        </div>
        <p className="panel-note">Enter a whole number from 40 to 600 mg/dL.</p>
        </>
      )}
    </section>
  );
}
