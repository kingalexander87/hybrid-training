import { useState } from 'react';
import { formatDay, todayISO } from '../domain/dates';
import { sevenDayAverages } from '../domain/stats';
import { addWeighIn, deleteWeighIn } from '../state/updates';
import { useStore } from '../state/Store';

export function WeightScreen() {
  const { snapshot, update } = useStore();
  const [date, setDate] = useState(todayISO());
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const points = sevenDayAverages(snapshot.weighIns.map((item) => ({ date: item.date, weightLb: item.weightLb })));
  const recent = [...snapshot.weighIns].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return (
    <div className="screen">
      <h1>Weight</h1>
      <p className="lede">A trend of weigh-ins. The line is a 7-day average of the days you’ve logged.</p>
      <div className="weight-split">
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(weight);
          if (!Number.isFinite(value) || value < 50 || value > 500) {
            setError('Enter a weight between 50 and 500 lb.');
            return;
          }
          update((state) => addWeighIn(state, { date, weightLb: Math.round(value * 10) / 10, note: note.trim() }));
          setWeight('');
          setNote('');
          setError(null);
        }}
      >
        <label className="field">
          <span>Weight (lb)</span>
          <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} />
        </label>
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="field">
          <span>Note, optional</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button type="submit" className="btn primary">
          Save weigh-in
        </button>
        {error ? <p className="note">{error}</p> : null}
      </form>
      <div className="weight-chart">
      <Trend points={points} />
      <ul className="log">
        {recent.map((item) => (
          <li key={item.id}>
            <span>
              <strong>{item.weightLb.toFixed(1)} lb</strong>
              <small>
                {formatDay(item.date)}
                {item.note ? ` · ${item.note}` : ''}
              </small>
            </span>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                if (armed === item.id) {
                  update((state) => deleteWeighIn(state, item.id));
                  setArmed(null);
                } else setArmed(item.id);
              }}
            >
              {armed === item.id ? 'Confirm' : 'Delete'}
            </button>
          </li>
        ))}
      </ul>
      </div>
      </div>
    </div>
  );
}

function Trend({ points }: { points: { date: string; weightLb: number; average: number }[] }) {
  if (points.length === 0) {
    return <p className="note">Your trend shows up here after the first weigh-in.</p>;
  }
  const width = 320;
  const height = 168;
  const pad = 18;
  const values = points.flatMap((point) => [point.weightLb, point.average]);
  let min = Math.min(...values) - 1;
  let max = Math.max(...values) + 1;
  if (max - min < 4) {
    const mid = (max + min) / 2;
    min = mid - 2;
    max = mid + 2;
  }
  const x = (index: number) => (points.length === 1 ? width / 2 : pad + (index * (width - pad * 2)) / (points.length - 1));
  const y = (value: number) => pad + ((max - value) / (max - min)) * (height - pad * 2);
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(point.average).toFixed(1)}`).join(' ');
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Weight trend with a 7-day average">
        <path d={line} className="trend-line" />
        {points.map((point, index) => (
          <circle key={point.date} cx={x(index)} cy={y(point.weightLb)} r="3.5" className="trend-dot" />
        ))}
      </svg>
      <figcaption>
        Dots are weigh-ins. The line is the 7-day average
        {points.length < 7 ? ', using the days you have so far' : ''}. {formatDay(points[0].date)} to {formatDay(points[points.length - 1].date)}.
      </figcaption>
    </figure>
  );
}
