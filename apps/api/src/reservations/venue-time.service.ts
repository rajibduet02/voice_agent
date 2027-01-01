import { Inject, Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import {
  APPLICATION_WEEKDAY_NAMES,
  applicationWeekdayName,
  formatDisplayDate,
  formatDisplayTime,
  getApplicationDayOfWeek,
} from '../common/utils/time.util';
import { CLOCK, Clock } from '../date-time/clock';
import { RelativeDateService } from '../date-time/relative-date.service';
import { VENUE_TIMEZONE } from './reservation.constants';

@Injectable()
export class VenueTimeService {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly relativeDateService: RelativeDateService,
  ) {}

  nowUtc(): Date {
    return this.clock.now();
  }

  getTimeContext(venueName: string, timezone = VENUE_TIMEZONE) {
    const now = this.clock.now();
    const local = DateTime.fromJSDate(now, { zone: 'utc' }).setZone(timezone);
    const localDate = local.toISODate() ?? '';
    const dayOfWeek = getApplicationDayOfWeek(localDate, timezone);
    const tomorrow = local.plus({ days: 1 }).toISODate() ?? '';
    const dayAfter = local.plus({ days: 2 }).toISODate() ?? '';
    return {
      success: true as const,
      venueName,
      timezone,
      currentUtc: now.toISOString(),
      currentLocalDate: localDate,
      currentYear: local.year,
      currentLocalTime: local.toFormat('HH:mm'),
      formattedLocalDate: formatDisplayDate(localDate, timezone),
      formattedLocalTime: formatDisplayTime(now, timezone),
      dayName: APPLICATION_WEEKDAY_NAMES[dayOfWeek],
      dayOfWeek,
      today: localDate,
      tomorrow,
      dayAfterTomorrow: dayAfter,
      relativeDates: {
        today: { date: localDate, dayName: applicationWeekdayName(dayOfWeek) },
        tomorrow: {
          date: tomorrow,
          dayName: applicationWeekdayName(getApplicationDayOfWeek(tomorrow, timezone)),
        },
        dayAfterTomorrow: {
          date: dayAfter,
          dayName: applicationWeekdayName(getApplicationDayOfWeek(dayAfter, timezone)),
        },
      },
    };
  }

  resolveDate(expression: string, timezone = VENUE_TIMEZONE) {
    return this.relativeDateService.resolveForTimezone({ timezone, expression });
  }
}
