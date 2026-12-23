/** Formats a database date as YYYY-MM-DD without shifting it across time zones. */
export const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

/** Reads HH:MM:SS or MM:SS. Returns 0 when there is no usable time. */
export const durationToSeconds = (duration) => {
  if (!/^\d{1,3}(:[0-5]?\d){1,2}$/.test(duration ?? '')) return 0;
  return duration.split(':').reduce((total, part) => total * 60 + Number(part), 0);
};
