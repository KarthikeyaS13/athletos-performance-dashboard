import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Droplets, Minus, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { FoodDialog } from '../components/Nutrition/FoodDialog';
import { Button } from '../components/UI/Button';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { IconButton } from '../components/UI/IconButton';
import { PageHeader } from '../components/UI/PageHeader';
import { TextField } from '../components/UI/TextField';
import { removeNutritionEntry, updateHydration } from '../store/slices/nutritionSlice';
import { toDay } from '../utils/calculations';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const EMPTY_DAY = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [], hydration: 0 };
const TARGETS = [
  { key: 'calories', target: 'dailyCalories', label: 'Energy', unit: 'kcal', bar: 'bg-accent' },
  { key: 'protein', target: 'dailyProtein', label: 'Protein', unit: 'g', bar: 'bg-swim' },
  { key: 'carbs', target: 'dailyCarbs', label: 'Carbs', unit: 'g', bar: 'bg-success' },
  { key: 'fat', target: 'dailyFat', label: 'Fat', unit: 'g', bar: 'bg-warning' },
];

const Progress = ({ label, value, target, unit, bar }) => (
  <li>
    <p className="mb-1 flex justify-between gap-3 text-sm">
      <span className="font-medium text-ink">{label}</span>
      <span className="text-muted"><span className="font-bold text-ink">{value}</span>{target ? ` of ${target}` : ''} {unit}</span>
    </p>
    {target > 0 && (
      <div className="h-2 overflow-hidden rounded-full bg-track">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
      </div>
    )}
  </li>
);

const Meal = ({ name, items, onAdd, onRemove }) => (
  <Card flush>
    <div className="flex items-center justify-between border-b border-line bg-raised py-1 pl-4 pr-2">
      <h2 className="font-bold text-ink">{name}</h2>
      <Button variant="ghost" size="sm" onClick={onAdd} aria-label={`Add food to ${name.toLowerCase()}`}>
        <PlusCircle size={16} aria-hidden="true" /> Add food
      </Button>
    </div>
    {items.length === 0 ? <p className="px-4 py-3 text-sm text-muted">Nothing logged.</p> : (
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-1 pl-4 pr-2">
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium text-ink">{item.name}</p>
              <p className="text-xs text-muted">{item.quantity} {item.unit}, {item.protein} g protein, {item.carbs} g carbs, {item.fat} g fat</p>
            </div>
            <span className="whitespace-nowrap text-sm font-bold text-ink">{item.calories} kcal</span>
            <IconButton icon={Trash2} danger label={`Remove ${item.name}`} onClick={() => onRemove(item)} />
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const NutritionTracker = () => {
  const dispatch = useDispatch();
  const [date, setDate] = useState(() => toDay(new Date()));
  const [adding, setAdding] = useState(null); // the meal being added to
  const [error, setError] = useState('');
  const day = useSelector((state) => state.nutrition.data)[date] ?? EMPTY_DAY;
  const targets = useSelector((state) => state.settings.targets);
  const total = (key) => MEALS.flatMap((meal) => day[meal]).reduce((sum, item) => sum + (item[key] || 0), 0);

  const change = async (action) => {
    setError('');
    try {
      await dispatch(action).unwrap();
    } catch (message) {
      setError(message);
    }
  };
  const setWater = (quantity) => change(updateHydration({ date, quantity }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nutrition"
        action={<TextField label="Day" type="date" value={date} onChange={(e) => setDate(e.target.value || toDay(new Date()))} />}
      >
        What you ate and drank, against your own targets.
      </PageHeader>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <DataGate needs={['nutrition', 'settings']} label="your meals">
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <div className="space-y-4">
            <Card>
              <h2 className="mb-4 text-lg font-bold text-ink">Totals</h2>
              <ul className="space-y-4">
                {TARGETS.map(({ key, target, ...rest }) => <Progress key={key} value={total(key)} target={Number(targets[target]) || 0} {...rest} />)}
              </ul>
              <Link to="/settings" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline">Change targets</Link>
            </Card>
            <Card>
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><Droplets size={18} className="text-accent" aria-hidden="true" /> Water</h2>
              <div className="mt-2 flex items-center justify-between">
                <IconButton icon={Minus} label="Remove a glass" disabled={day.hydration === 0} onClick={() => setWater(day.hydration - 1)} />
                <p aria-live="polite" className="font-semibold text-ink">{day.hydration} of {targets.dailyWater} glasses</p>
                <IconButton icon={Plus} label="Add a glass" onClick={() => setWater(day.hydration + 1)} />
              </div>
            </Card>
          </div>
          <div className="space-y-4 lg:col-span-2">
            {MEALS.map((meal) => (
              <Meal
                key={meal} name={meal} items={day[meal]} onAdd={() => setAdding(meal)}
                onRemove={(item) => change(removeNutritionEntry({ date, meal, itemId: item.id }))}
              />
            ))}
          </div>
        </div>
      </DataGate>
      {adding && <FoodDialog date={date} meal={adding} onClose={() => setAdding(null)} />}
    </div>
  );
};

export default NutritionTracker;
