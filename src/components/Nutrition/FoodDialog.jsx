import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Button } from '../UI/Button';
import { Dialog } from '../UI/Dialog';
import { TextField } from '../UI/TextField';
import { addNutritionEntry } from '../../store/slices/nutritionSlice';
import { lookUpFood } from '../../utils/nutrition';

const NUTRIENTS = [
  { key: 'calories', label: 'Calories (kcal)', required: true },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
];

/** Looks a food up, and asks for the numbers when nobody knows it. */
export const FoodDialog = ({ date, meal, onClose }) => {
  const dispatch = useDispatch();
  const [food, setFood] = useState({ name: '', type: 'cooked', grams: 100 });
  const [manual, setManual] = useState(null); // set once a lookup finds nothing
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (key) => (e) => setFood({ ...food, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const values = manual
        ? Object.fromEntries(NUTRIENTS.map(({ key }) => [key, Math.round(Number(manual[key]) || 0)]))
        : await lookUpFood(food.name, food.type, Number(food.grams));
      if (!values) {
        setManual({ calories: '', protein: '', carbs: '', fat: '' });
        return;
      }
      await dispatch(addNutritionEntry({
        date,
        meal,
        item: { id: crypto.randomUUID(), name: `${food.name.trim()} (${food.type})`, quantity: Number(food.grams), unit: 'g', ...values },
      })).unwrap();
      onClose();
    } catch (message) {
      setError(typeof message === 'string' ? message : 'Could not save this food. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={`Add to ${meal.toLowerCase()}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <TextField label="Food name" required maxLength={200} placeholder="For example, rice" value={food.name} onChange={change('name')} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Type" as="select" value={food.type} onChange={change('type')}>
            <option value="cooked">Cooked</option>
            <option value="raw">Raw</option>
          </TextField>
          <TextField label="Grams" type="number" inputMode="numeric" min="1" required value={food.grams} onChange={change('grams')} />
        </div>
        {manual && (
          <>
            <p role="status" className="text-sm text-muted">We couldn't find this food. Enter the values for {food.grams} g, for example from the label.</p>
            <div className="grid grid-cols-2 gap-4">
              {NUTRIENTS.map(({ key, label, required }) => (
                <TextField
                  key={key} label={label} type="number" inputMode="decimal" min="0" step="any" required={required}
                  value={manual[key]} onChange={(e) => setManual({ ...manual, [key]: e.target.value })}
                />
              ))}
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" disabled={saving} className="w-full">Add food</Button>
      </form>
    </Dialog>
  );
};
