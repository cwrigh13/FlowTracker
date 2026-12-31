// Small bits of wording that more than one screen needs.

export const count = (number: number, one: string): string =>
  `${number.toLocaleString()} ${number === 1 ? one : `${one}s`}`;

/** Joins "a", "b" and "c" as "a, b and c". */
export const list = (words: string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

export const dateAndTime = (date: string): string =>
  new Date(date).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });

/** Today, yesterday or a number of days ago, by the calendar and not by the hour. */
export const daysSince = (date: string, now = new Date()): string => {
  const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(new Date(date))) / (24 * 60 * 60 * 1000));
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};
