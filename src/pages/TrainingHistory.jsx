import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Edit2, Trash2 } from 'lucide-react';
import { Button } from '../components/UI/Button';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { ConfirmDialog, Dialog } from '../components/UI/Dialog';
import { IconButton } from '../components/UI/IconButton';
import { PageHeader } from '../components/UI/PageHeader';
import { NoWorkouts } from '../components/Workouts/NoWorkouts';
import { SPORT_ICONS } from '../components/Workouts/sportIcons';
import { WorkoutForm } from '../components/Workouts/WorkoutForm';
import { deleteWorkout, updateWorkout } from '../store/slices/workoutsSlice';
import { formatDay, formatDuration } from '../utils/format';
import { formatDistance } from '../utils/workoutSchema';

const describe = (workout) => `${workout.sport}, ${formatDay(workout.date)}`;

const SportCell = ({ workout }) => {
  const { icon: Icon, className } = SPORT_ICONS[workout.sport] ?? SPORT_ICONS.Running;
  return (
    <div className="flex items-start gap-2">
      <Icon size={16} className={`mt-0.5 flex-shrink-0 ${className}`} aria-hidden="true" />
      <div>
        <span className="font-semibold text-ink">{workout.sport}</span>
        <span className="block text-xs text-muted md:hidden">{[workout.type, `effort ${workout.rpe}`, `load ${workout.loadScore}`].filter(Boolean).join(', ')}</span>
        {workout.stravaActivityId && (
          <a href={`https://www.strava.com/activities/${workout.stravaActivityId}`} target="_blank" rel="noreferrer" className="block py-1 text-xs font-bold text-accent underline">
            View on Strava
          </a>
        )}
      </div>
    </div>
  );
};

// Phones show type, effort and load under the sport instead of in columns of their own
const WIDE_ONLY = 'hidden md:table-cell';

const COLUMNS = [
  { accessorKey: 'date', header: 'Date', cell: (info) => <span className="whitespace-nowrap">{formatDay(info.getValue(), 'MMM d, yyyy')}</span> },
  { accessorKey: 'sport', header: 'Sport', cell: ({ row }) => <SportCell workout={row.original} /> },
  { accessorKey: 'type', header: 'Type', meta: WIDE_ONLY },
  {
    id: 'volume',
    header: 'Amount',
    enableSorting: false,
    cell: ({ row: { original: w } }) => (
      <>
        {formatDistance(w) && <span className="block whitespace-nowrap text-ink">{formatDistance(w)}</span>}
        {formatDuration(w.duration)}
      </>
    ),
  },
  { accessorKey: 'rpe', header: 'Effort', meta: WIDE_ONLY, cell: (info) => `${info.getValue()} / 10` },
  { accessorKey: 'loadScore', header: 'Load', meta: WIDE_ONLY, cell: (info) => <span className="font-bold text-ink">{info.getValue()}</span> },
];

const SORT = {
  asc: { icon: ArrowUp, label: 'ascending' },
  desc: { icon: ArrowDown, label: 'descending' },
  none: { icon: ArrowUpDown, label: 'none' },
};

const ColumnHeader = ({ header }) => {
  const { column, getContext } = header;
  const title = flexRender(column.columnDef.header, getContext());
  const { icon: Icon, label } = SORT[column.getIsSorted() || 'none'];
  return (
    <th scope="col" aria-sort={column.getCanSort() ? label : undefined} className={`px-3 text-xs font-bold text-muted sm:px-4 ${column.columnDef.meta ?? ''}`}>
      {column.getCanSort() ? (
        <button type="button" onClick={column.getToggleSortingHandler()} className="flex min-h-11 items-center gap-1.5 hover:text-accent">
          {title} <Icon size={12} aria-hidden="true" />
        </button>
      ) : title}
    </th>
  );
};

const WorkoutTable = ({ workouts, onEdit, onDelete }) => {
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageSize: 10, pageIndex: 0 });
  const table = useReactTable({
    data: workouts,
    columns: COLUMNS,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <Card flush>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-muted">
          <thead className="border-b border-line bg-raised">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => <ColumnHeader key={header.id} header={header} />)}
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-line">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="align-top hover:bg-raised">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={`px-3 py-3 sm:px-4 ${cell.column.columnDef.meta ?? ''}`}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
                <td className="px-1">
                  <div className="flex flex-col justify-end sm:flex-row">
                    <IconButton icon={Edit2} label={`Edit ${describe(row.original)}`} onClick={() => onEdit(row.original)} />
                    <IconButton icon={Trash2} danger label={`Delete ${describe(row.original)}`} onClick={() => onDelete(row.original)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-line p-3 text-sm text-muted">
        <span>Page {pagination.pageIndex + 1} of {table.getPageCount()}</span>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </Button>
          <Button variant="secondary" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
};

const TrainingHistory = () => {
  const workouts = useSelector((state) => state.workouts.data);
  const dispatch = useDispatch();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  return (
    <div className="space-y-5">
      <PageHeader title="Training History">Every workout you logged or imported.</PageHeader>
      <DataGate needs={['workouts']} label="your workouts">
        {workouts.length
          ? <WorkoutTable workouts={workouts} onEdit={setEditing} onDelete={setDeleting} />
          : <NoWorkouts>Log a run, ride, swim or strength session, or connect Strava in Settings. It appears here.</NoWorkouts>}
      </DataGate>

      {editing && (
        <Dialog title="Edit workout" onClose={() => setEditing(null)} className="max-w-2xl">
          <WorkoutForm
            workout={editing}
            submitLabel="Save changes"
            onSave={async (workout) => {
              await dispatch(updateWorkout(workout)).unwrap();
              setEditing(null);
            }}
          />
        </Dialog>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this workout?"
          confirmLabel="Delete"
          onConfirm={() => dispatch(deleteWorkout(deleting.id)).unwrap()}
          onClose={() => setDeleting(null)}
        >
          {describe(deleting)}. Records it set go back to your next best time. This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
};

export default TrainingHistory;
