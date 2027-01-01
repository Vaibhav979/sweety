import { useState, useEffect, type FormEvent } from "react";
import {
  getReadings,
  createReading,
  updateReading,
  deleteReading,
} from "./api";

const slots = [
  { id: "MORNING_FASTING", label: "Morning (fasting)" },
  { id: "AFTER_BREAKFAST", label: "After breakfast" },
  { id: "AFTER_LUNCH", label: "After lunch" },
  { id: "AFTER_DINNER", label: "After dinner" },
];

type Reading = { id: string; slot: string; value: number };

export default function ReadingsDashboard({ onReadingChange }: { onReadingChange?: () => void }) {
  const [date, setDate] = useState("");
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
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
    <>
      <input
        type="date"
        aria-label="Readings date"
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

      {error && <p role="alert">{error}</p>}
      {!date ? (
        <p>Select a date.</p>
      ) : loading ? (
        <p>Loading...</p>
      ) : loadFailed ? null : (
        slots.map((slot) => {
          const reading = readings.find((r) => r.slot === slot.id);

          return (
            <div key={slot.id}>
              <h3>{slot.label}</h3>
              {!reading && <p>No reading yet</p>}
              <form
                key={`${date}-${reading?.id}-${reading?.value}`}
                onSubmit={(e) => save(e, slot.id, reading)}
              >
                <input
                  name="value"
                  aria-label={slot.label + " glucose value"}
                  type="number"
                  required
                  min={40}
                  max={600}
                  step={1}
                  defaultValue={reading?.value}
                  placeholder="mg/dl"
                  disabled={busy}
                />
                <button disabled={busy}>{reading ? "Update" : "Add"}</button>
                {reading && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(reading.id)}
                  >
                    Delete
                  </button>
                )}
              </form>
            </div>
          );
        })
      )}
    </>
  );
}
