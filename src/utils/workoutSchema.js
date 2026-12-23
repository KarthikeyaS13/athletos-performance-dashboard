import * as Yup from 'yup';

export const SPORTS = ['Running', 'Cycling', 'Swimming', 'Strength Training'];
export const WORKOUT_TYPES = ['Base', 'Tempo', 'Threshold', 'VO2Max', 'Long', 'Recovery', 'Race'];

export const distanceUnit = (sport) => (sport === 'Swimming' ? 'm' : 'km');

/** "5 km", "1500 m", or nothing when there is no distance. */
export const formatDistance = ({ distance, sport }) => (distance ? `${distance} ${distanceUnit(sport)}` : '');

/** Every duration in a form goes through this: it must be longer than nothing. */
export const durationRule = (message) =>
  Yup.string().required(message).test('not-zero', message, (value) => /[1-9]/.test(value || ''));

export const WorkoutSchema = Yup.object({
  date: Yup.string().required('Enter a date'),
  distance: Yup.number().when('sport', {
    is: 'Strength Training',
    then: () => Yup.mixed().nullable(),
    otherwise: () => Yup.number().moreThan(0, 'Enter a distance above zero').required('Enter a distance'),
  }),
  duration: durationRule('Enter how long it took'),
  rpe: Yup.number().min(1).max(10).required('Choose an effort level'),
});
