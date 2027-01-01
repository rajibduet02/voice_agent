import { Inject, Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import {
  APPLICATION_WEEKDAY_NAMES,
  applicationWeekdayName,
  formatDisplayDate,
  getApplicationDayOfWeek,
} from '../common/utils/time.util';
import { CLOCK, Clock } from './clock';
import { OrganizationTimeService } from './organization-time.service';

export type ResolveDateSuccess = {
  success: true;
  originalExpression: string;
  resolvedDate: string;
  formattedDate: string;
  dayName: string;
  dayOfWeek: number;
  timezone: string;
  interpretation: string;
  reference: {
    currentLocalDate: string;
    currentLocalTime: string;
  };
};

export type ResolveDateFailure = {
  success: false;
  clarificationRequired?: true;
  pastDate?: true;
  message: string;
  originalExpression: string;
};

export type ResolveDateResult = ResolveDateSuccess | ResolveDateFailure;

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const MONTH_MAP: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
  জানুয়ারি: 1,
  জানুয়ারী: 1,
  ফেব্রুয়ারি: 2,
  ফেব্রুয়ারী: 2,
  মার্চ: 3,
  এপ্রিল: 4,
  মে: 5,
  জুন: 6,
  জুলাই: 7,
  আগস্ট: 8,
  আগষ্ট: 8,
  সেপ্টেম্বর: 9,
  অক্টোবর: 10,
  নভেম্বর: 11,
  ডিসেম্বর: 12,
};

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const BANGLA_NUMBER_WORDS: Record<string, number> = {
  এক: 1,
  দুই: 2,
  দু: 2,
  তিন: 3,
  চার: 4,
  পাঁচ: 5,
  ছয়: 6,
  সাত: 7,
  আট: 8,
  নয়: 9,
  দশ: 10,
  এগারো: 11,
  বারো: 12,
  তেরো: 13,
  চৌদ্দ: 14,
  পনেরো: 15,
  ষোল: 16,
  ষোলো: 16,
  সতেরো: 17,
  আঠারো: 18,
  উনিশ: 19,
  বিশ: 20,
  একুশ: 21,
  বাইশ: 22,
  তেইশ: 23,
  চব্বিশ: 24,
  পঁচিশ: 25,
  ছাব্বিশ: 26,
  সাতাশ: 27,
  আটাশ: 28,
  ঊনত্রিশ: 29,
  উনত্রিশ: 29,
  ত্রিশ: 30,
  একত্রিশ: 31,
};

const BANGLA_ORDINAL_DAYS: Record<string, number> = {
  পহেলা: 1,
  পয়লা: 1,
  দোসরা: 2,
  তেসরা: 3,
  চৌঠা: 4,
};

const BANGLA_WEEKDAY_MAP: Record<string, number> = {
  রবিবার: 0,
  রবি: 0,
  সোমবার: 1,
  সোম: 1,
  মঙ্গলবার: 2,
  মঙ্গল: 2,
  বুধবার: 3,
  বুধ: 3,
  বৃহস্পতিবার: 4,
  বৃহস্পতি: 4,
  শুক্রবার: 5,
  শুক্র: 5,
  শনিবার: 6,
  শনি: 6,
};

@Injectable()
export class RelativeDateService {
  constructor(
    private readonly organizationTime: OrganizationTimeService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async resolveForTimezone(params: {
    timezone: string;
    expression: string;
    referenceUtc?: string;
    allowReferenceOverride?: boolean;
  }): Promise<ResolveDateResult> {
    const schedulingTimezone = this.organizationTime.assertValidTimezone(params.timezone);
    const now = this.resolveReferenceInstant(
      params.referenceUtc,
      params.allowReferenceOverride === true,
    );
    const today = DateTime.fromJSDate(now, { zone: 'utc' }).setZone(schedulingTimezone).toISODate();
    if (!today) {
      return this.clarification(params.expression);
    }
    return this.finalizeResolution({
      expression: params.expression,
      today,
      schedulingTimezone,
      currentLocalTime: DateTime.fromJSDate(now, { zone: 'utc' })
        .setZone(schedulingTimezone)
        .toFormat('HH:mm'),
    });
  }

  async resolveExpression(params: {
    organizationSlug: string;
    expression: string;
    timezone?: string;
    /** Test/dev only. Ignored in production public requests. */
    referenceUtc?: string;
    allowReferenceOverride?: boolean;
  }): Promise<ResolveDateResult> {
    const organization = await this.organizationTime.getOrganizationTimezone(
      params.organizationSlug,
    );
    const timezone = params.timezone
      ? this.organizationTime.assertValidTimezone(params.timezone)
      : organization.timezone;

    // Organization timezone remains authoritative for scheduling; optional timezone is display/context.
    const schedulingTimezone = organization.timezone;
    void timezone;

    const now = this.resolveReferenceInstant(
      params.referenceUtc,
      params.allowReferenceOverride === true,
    );
    const context = await this.organizationTime.getTimeContext(params.organizationSlug, {
      now,
    });
    const today = context.current.localDate;
    return this.finalizeResolution({
      expression: params.expression,
      today,
      schedulingTimezone,
      currentLocalTime: context.current.localTime,
    });
  }

  private finalizeResolution(params: {
    expression: string;
    today: string;
    schedulingTimezone: string;
    currentLocalTime: string;
  }): ResolveDateResult {
    const { today, schedulingTimezone } = params;
    const normalized = this.normalizeExpression(params.expression);

    if (!normalized) {
      return this.clarification(params.expression);
    }

    if (this.isAmbiguous(normalized)) {
      return this.clarification(params.expression);
    }

    const resolved = this.parseExpression(normalized, today, schedulingTimezone);
    if (!resolved) {
      return this.clarification(params.expression);
    }

    if (resolved.date < today) {
      return {
        success: false,
        pastDate: true,
        message:
          'That date is in the past. Please choose today or a future date.',
        originalExpression: params.expression,
      };
    }

    const dayOfWeek = getApplicationDayOfWeek(resolved.date, schedulingTimezone);
    return {
      success: true,
      originalExpression: params.expression,
      resolvedDate: resolved.date,
      formattedDate: `${applicationWeekdayName(dayOfWeek)}, ${formatDisplayDate(resolved.date, schedulingTimezone)}`,
      dayName: APPLICATION_WEEKDAY_NAMES[dayOfWeek],
      dayOfWeek,
      timezone: schedulingTimezone,
      interpretation: resolved.interpretation,
      reference: {
        currentLocalDate: today,
        currentLocalTime: params.currentLocalTime,
      },
    };
  }

  private resolveReferenceInstant(
    referenceUtc: string | undefined,
    allow: boolean,
  ): Date {
    if (!allow || !referenceUtc) {
      return this.clock.now();
    }
    const parsed = DateTime.fromISO(referenceUtc, { zone: 'utc' });
    if (!parsed.isValid) {
      return this.clock.now();
    }
    return parsed.toJSDate();
  }

  private normalizeExpression(expression: string): string {
    const asciiDigits = expression.replace(/[০-৯]/g, (digit) => BANGLA_DIGIT_MAP[digit] ?? digit);
    return asciiDigits
      .trim()
      .toLowerCase()
      .replace(/[।,?]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1')
      .replace(
        /(^|\s)(আমি|আমার|চাই|চাইতেছি|চাইছি|নিতে|জন্য|একটা|একটি|প্লিজ|please)(?=\s|$)/g,
        ' ',
      )
      .replace(/\s+(তারিখ|তারিখে)$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private isAmbiguous(normalized: string): boolean {
    if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(normalized)) {
      return true;
    }
    const ambiguous = [
      'next weekend',
      'this weekend',
      'sometime next week',
      'next week',
      'later',
      'soon',
      'after a few days',
      'in a few days',
      'whenever',
    ];
    return ambiguous.includes(normalized);
  }

  private parseExpression(
    normalized: string,
    todayYmd: string,
    timeZone: string,
  ): { date: string; interpretation: string } | null {
    if (normalized === 'today') {
      return { date: todayYmd, interpretation: 'today' };
    }
    if (
      normalized === 'tomorrow' ||
      normalized === 'next day' ||
      normalized === 'the next day'
    ) {
      return {
        date: this.organizationTime.addLocalDays(todayYmd, 1, timeZone),
        interpretation: normalized === 'tomorrow' ? 'tomorrow' : 'next day',
      };
    }
    if (
      normalized === 'day after tomorrow' ||
      normalized === 'the day after tomorrow'
    ) {
      return {
        date: this.organizationTime.addLocalDays(todayYmd, 2, timeZone),
        interpretation: 'day after tomorrow',
      };
    }

    const thisWeekday = normalized.match(/^this (sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
    if (thisWeekday) {
      return {
        date: this.findWeekday(todayYmd, WEEKDAY_MAP[thisWeekday[1]], timeZone, 'this'),
        interpretation: `this ${thisWeekday[1]}`,
      };
    }

    const nextWeekday = normalized.match(/^next (sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
    if (nextWeekday) {
      return {
        date: this.findWeekday(todayYmd, WEEKDAY_MAP[nextWeekday[1]], timeZone, 'next'),
        interpretation: `next ${nextWeekday[1]}`,
      };
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      this.organizationTime.parseStrictYmd(normalized);
      return { date: normalized, interpretation: 'iso-date' };
    }

    const monthDayYear = normalized.match(
      /^(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec) (\d{1,2})(?: (\d{4}))?$/,
    );
    if (monthDayYear) {
      return this.resolveMonthDay(
        MONTH_MAP[monthDayYear[1]],
        Number(monthDayYear[2]),
        monthDayYear[3] ? Number(monthDayYear[3]) : undefined,
        todayYmd,
        timeZone,
      );
    }

    const dayMonthYear = normalized.match(
      /^(\d{1,2}) (january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?: (\d{4}))?$/,
    );
    if (dayMonthYear) {
      return this.resolveMonthDay(
        MONTH_MAP[dayMonthYear[2]],
        Number(dayMonthYear[1]),
        dayMonthYear[3] ? Number(dayMonthYear[3]) : undefined,
        todayYmd,
        timeZone,
      );
    }

    return (
      this.parseBanglaExpression(normalized, todayYmd, timeZone) ??
      this.extractBanglaDatePhrase(normalized, todayYmd, timeZone)
    );
  }

  private parseBanglaExpression(
    normalized: string,
    todayYmd: string,
    timeZone: string,
  ): { date: string; interpretation: string } | null {
    if (normalized === 'আজ' || normalized === 'আজকে' || normalized === 'আজকের') {
      return { date: todayYmd, interpretation: 'today' };
    }
    if (
      normalized === 'কাল' ||
      normalized === 'কালকে' ||
      normalized === 'কালকের' ||
      normalized === 'আগামীকাল' ||
      normalized === 'আগামী কাল' ||
      normalized === 'আগামীকালকে' ||
      normalized === 'আগামীকালকের'
    ) {
      return {
        date: this.organizationTime.addLocalDays(todayYmd, 1, timeZone),
        interpretation: 'tomorrow',
      };
    }
    if (
      normalized === 'পরশু' ||
      normalized === 'পরশুদিন' ||
      normalized === 'পরশু দিন' ||
      normalized === 'আগামী পরশু'
    ) {
      return {
        date: this.organizationTime.addLocalDays(todayYmd, 2, timeZone),
        interpretation: 'day after tomorrow',
      };
    }

    const daysLater = normalized.match(/^(\d+|এক|দুই|দু|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ) দিন পর$/);
    if (daysLater) {
      const days = BANGLA_NUMBER_WORDS[daysLater[1]] ?? Number(daysLater[1]);
      if (days >= 1 && days <= 31) {
        return {
          date: this.organizationTime.addLocalDays(todayYmd, days, timeZone),
          interpretation: `${days} days later`,
        };
      }
    }

    const englishDaysLater = normalized.match(/^(?:in )?(\d+) days?(?: later| after| from now)?$/);
    if (englishDaysLater && /day/.test(normalized)) {
      const days = Number(englishDaysLater[1]);
      if (days >= 1 && days <= 31) {
        return {
          date: this.organizationTime.addLocalDays(todayYmd, days, timeZone),
          interpretation: `${days} days later`,
        };
      }
    }

    const banglaWeekday = normalized.match(
      /^(এই|আগামী|নেক্সট)?\s*(রবিবার|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার|রবি|সোম|মঙ্গল|বুধ|বৃহস্পতি|শুক্র|শনি)(?:বার)?(?:ে|এ)?$/,
    );
    if (banglaWeekday) {
      const weekday = BANGLA_WEEKDAY_MAP[banglaWeekday[2]];
      const mode = banglaWeekday[1] === 'আগামী' || banglaWeekday[1] === 'নেক্সট' ? 'next' : 'this';
      return {
        date: this.findWeekday(todayYmd, weekday, timeZone, mode),
        interpretation: `${mode} ${banglaWeekday[2]}`,
      };
    }

    const monthNames =
      'জানুয়ারি|জানুয়ারী|ফেব্রুয়ারি|ফেব্রুয়ারী|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|আগষ্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর';
    const dayToken =
      'পহেলা|পয়লা|দোসরা|তেসরা|চৌঠা|একত্রিশ|ঊনত্রিশ|উনত্রিশ|ছাব্বিশ|সাতাশ|আটাশ|পঁচিশ|চব্বিশ|তেইশ|বাইশ|একুশ|আঠারো|সতেরো|পনেরো|চৌদ্দ|এগারো|বারো|তেরো|ষোলো|বিশ|দশ|নয়|আট|সাত|ছয়|পাঁচ|চার|তিন|দুই|এক|ষোল|\\d{1,2}(?:লা|রা|ই|ঠা)?';
    const ordinal = normalized.match(
      new RegExp(`^(${dayToken})\\s+(${monthNames})(?:ের|র)?(?:\\s+(\\d{4}))?$`),
    );
    if (ordinal) {
      return this.resolveMonthDay(
        MONTH_MAP[ordinal[2]],
        this.parseBanglaDay(ordinal[1]),
        ordinal[3] ? Number(ordinal[3]) : undefined,
        todayYmd,
        timeZone,
      );
    }

    const monthFirst = normalized.match(
      new RegExp(`^(${monthNames})(?:ের|র)?\\s+(${dayToken})(?:\\s+(\\d{4}))?$`),
    );
    if (monthFirst) {
      return this.resolveMonthDay(
        MONTH_MAP[monthFirst[1]],
        this.parseBanglaDay(monthFirst[2]),
        monthFirst[3] ? Number(monthFirst[3]) : undefined,
        todayYmd,
        timeZone,
      );
    }

    return null;
  }

  private parseBanglaDay(token: string): number {
    if (BANGLA_ORDINAL_DAYS[token] != null) {
      return BANGLA_ORDINAL_DAYS[token];
    }
    if (BANGLA_NUMBER_WORDS[token] != null) {
      return BANGLA_NUMBER_WORDS[token];
    }
    const stripped = token.replace(/(লা|রা|ই|ঠা)$/g, '');
    if (BANGLA_ORDINAL_DAYS[stripped] != null) {
      return BANGLA_ORDINAL_DAYS[stripped];
    }
    if (BANGLA_NUMBER_WORDS[stripped] != null) {
      return BANGLA_NUMBER_WORDS[stripped];
    }
    return Number(stripped);
  }

  private extractBanglaDatePhrase(
    normalized: string,
    todayYmd: string,
    timeZone: string,
  ): { date: string; interpretation: string } | null {
    const phrases = [
      'আগামীকালকের',
      'আগামীকালকে',
      'আগামীকাল',
      'আগামী কাল',
      'আগামী পরশু',
      'পরশুদিন',
      'পরশু দিন',
      'পরশু',
      'কালকের',
      'কালকে',
      'আজকের',
      'আজকে',
      'আজ',
      'কাল',
    ];
    for (const phrase of phrases) {
      if (normalized.includes(phrase)) {
        return this.parseBanglaExpression(phrase, todayYmd, timeZone);
      }
    }

    const weekday = normalized.match(
      /(এই|আগামী|নেক্সট)?\s*(রবিবার|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার)(?:ে|এ)?/,
    );
    if (weekday) {
      return this.parseBanglaExpression(weekday[0].trim(), todayYmd, timeZone);
    }

    const monthDay = normalized.match(
      /(পহেলা|পয়লা|দোসরা|তেসরা|চৌঠা|\d{1,2}(?:লা|রা|ই|ঠা)?)\s+(জানুয়ারি|জানুয়ারী|ফেব্রুয়ারি|ফেব্রুয়ারী|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|আগষ্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)(?:\s+\d{4})?/,
    );
    if (monthDay) {
      return this.parseBanglaExpression(monthDay[0].trim(), todayYmd, timeZone);
    }

    return null;
  }

  private resolveMonthDay(
    month: number,
    day: number,
    year: number | undefined,
    todayYmd: string,
    timeZone: string,
  ): { date: string; interpretation: string } | null {
    if (!month || day < 1 || day > 31) {
      return null;
    }
    const today = DateTime.fromISO(todayYmd, { zone: timeZone });
    const targetYear = year ?? today.year;
    let candidate = DateTime.fromObject(
      { year: targetYear, month, day },
      { zone: timeZone },
    );
    if (!candidate.isValid || !candidate.toISODate()) {
      return null;
    }
    if (!year && candidate.toISODate()! < todayYmd) {
      candidate = candidate.plus({ years: 1 });
      if (!candidate.isValid || !candidate.toISODate()) {
        return null;
      }
    }
    return {
      date: candidate.toISODate()!,
      interpretation: year ? 'absolute-date' : 'month-day-upcoming',
    };
  }

  /**
   * this <weekday>: nearest upcoming including today
   * next <weekday>: strictly after today (if today is that weekday, jump 7 days)
   */
  private findWeekday(
    todayYmd: string,
    targetDow: number,
    timeZone: string,
    mode: 'this' | 'next',
  ): string {
    const todayDow = getApplicationDayOfWeek(todayYmd, timeZone);
    let delta = (targetDow - todayDow + 7) % 7;
    if (mode === 'next' && delta === 0) {
      delta = 7;
    }
    return this.organizationTime.addLocalDays(todayYmd, delta, timeZone);
  }

  private clarification(expression: string): ResolveDateFailure {
    return {
      success: false,
      clarificationRequired: true,
      message:
        'Please provide a specific date, such as August 10 or next Monday.',
      originalExpression: expression,
    };
  }
}
