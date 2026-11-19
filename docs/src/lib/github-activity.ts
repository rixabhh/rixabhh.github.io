type ContributionLevel = 'NONE' | 'FIRST_QUARTILE' | 'SECOND_QUARTILE' | 'THIRD_QUARTILE' | 'FOURTH_QUARTILE';

interface ContributionDay {
  date: string;
  contributionCount: number;
  contributionLevel: ContributionLevel;
  weekday: number;
}

interface ContributionCalendar {
  totalContributions: number;
  weeks: { contributionDays: ContributionDay[] }[];
}

interface CalendarResponse {
  errors?: unknown[];
  data?: {
    user?: {
      contributionsCollection: { contributionCalendar: ContributionCalendar };
    };
  };
}

const query = `
  query ContributionCalendar($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
      }
    }
  }
`;

export async function loadContributionCalendar(login: string) {
  const token: string | undefined = import.meta.env.GITHUB_ACTIVITY_TOKEN;
  if (!token) return null;

  try {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { login } }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;

    const result: CalendarResponse = await response.json();
    const calendar = result.data?.user?.contributionsCollection?.contributionCalendar;
    if (result.errors?.length || !calendar?.weeks.length) return null;

    const days = calendar.weeks.flatMap(({ contributionDays }) => contributionDays);
    const hasInvalidDay = days.some(({ date, contributionCount, weekday }) =>
      !Number.isFinite(Date.parse(date)) ||
      !Number.isInteger(contributionCount) || contributionCount < 0 ||
      !Number.isInteger(weekday) || weekday < 0 || weekday > 6
    );
    return days.length && !hasInvalidDay && Number.isInteger(calendar.totalContributions)
      ? calendar
      : null;
  } catch {
    return null;
  }
}
