/** Chart colours that follow the theme. The values live in src/theme.css. */
const color = (token) => `rgb(var(--${token}))`;

export const SPORT_COLORS = {
  Running: color('accent'),
  Cycling: color('success'),
  Swimming: color('swim'),
  'Strength Training': color('warning'),
};

export const CHART = {
  accent: color('accent'),
  success: color('success'),
  warning: color('warning'),
  danger: color('danger'),
  empty: color('track'),
};

export const gridProps = { strokeDasharray: '3 3', stroke: color('line') };
export const axisProps = { stroke: color('muted'), tick: { fontSize: 12, fill: color('muted') }, tickLine: false };
export const tooltipProps = {
  contentStyle: {
    backgroundColor: color('surface'),
    border: `1px solid ${color('line')}`,
    borderRadius: '12px',
    color: color('ink'),
  },
  labelStyle: { color: color('ink') },
  itemStyle: { color: color('ink') },
  cursor: { fill: color('raised'), stroke: color('line') },
};
