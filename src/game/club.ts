// The real club: where to join and when it runs. Change it here when the
// schedule on https://thecubs-runclub.nl changes

export const CLUB_LINKS = {
  meetup: "https://www.meetup.com/the-cubs-run-club-eindhoven",
  strava: "https://www.strava.com/clubs/1193808",
};

export const FOUNDER = "Nelson";

export type ClubRunId = "tuesday" | "thursday" | "saturday";

interface ClubRun {
  // As in Date.getDay(): 0 is Sunday
  weekday: number;
  day: string;
  time: string;
  description: string;
  // Who leads it, if that's always the same person
  coach?: string;
}

const CLUB_RUNS: Record<ClubRunId, ClubRun> = {
  tuesday: {
    weekday: 2,
    day: "Tuesday",
    time: "19:00",
    description: "5 km of intervals",
    coach: "Yves",
  },
  thursday: {
    weekday: 4,
    day: "Thursday",
    time: "19:00",
    description: "6 km, easy",
  },
  saturday: {
    weekday: 6,
    day: "Saturday",
    time: "09:15",
    description: "5 km, then coffee",
  },
};

// Days until a run; one that already started today is a week away
function getDaysUntil({ weekday, time }: ClubRun, now: Date) {
  const days = (weekday - now.getDay() + 7) % 7;
  const clock = now.toTimeString().slice(0, 5);
  return days === 0 && clock >= time ? 7 : days;
}

// No dates: a run may be skipped on a holiday, and Meetup knows
function describe({ day, time, description }: ClubRun) {
  return `every ${day} ${time}, ${description}`;
}

// "Coach Yves", or null when the run has no fixed coach
export function getCoach(id?: ClubRunId) {
  const name = id && CLUB_RUNS[id].coach;
  return name ? `Coach ${name}` : null;
}

export function describeClubRun(id: ClubRunId) {
  const coach = getCoach(id);
  return `${coach ? ` with ${coach}` : ""}: ${describe(CLUB_RUNS[id])}`;
}

export function describeNextRun(now = new Date()) {
  const [next] = Object.values(CLUB_RUNS).sort((a, b) =>
    getDaysUntil(a, now) - getDaysUntil(b, now)
  );
  return describe(next);
}
