import { fieldLabel } from '../constants.js';

export default function MissingFields({ fields }) {
  if (!fields?.length) return null;
  return (
    <ul className="missing">
      {fields.map((f) => (
        <li key={f}>{fieldLabel(f)}</li>
      ))}
    </ul>
  );
}
