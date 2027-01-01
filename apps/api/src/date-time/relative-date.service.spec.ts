import { FixedClock } from './clock';
import { OrganizationTimeService } from './organization-time.service';
import { RelativeDateService } from './relative-date.service';

describe('RelativeDateService', () => {
  const fixedUtc = new Date('2026-08-08T13:25:00.000Z');
  const prisma = {
    organization: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'org-1',
        name: 'CarePoint Clinic',
        slug: 'carepoint-clinic',
        timezone: 'Asia/Dhaka',
      }),
    },
  };
  const organizationTime = new OrganizationTimeService(
    prisma as never,
    new FixedClock(fixedUtc),
  );
  const service = new RelativeDateService(organizationTime, new FixedClock(fixedUtc));

  async function resolve(expression: string) {
    return service.resolveExpression({
      organizationSlug: 'carepoint-clinic',
      expression,
      allowReferenceOverride: true,
      referenceUtc: fixedUtc.toISOString(),
    });
  }

  it('resolves tomorrow and day after tomorrow in Asia/Dhaka', async () => {
    const tomorrow = await resolve('tomorrow');
    expect(tomorrow).toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
      dayName: 'Sunday',
    });
    const dayAfter = await resolve('day after tomorrow');
    expect(dayAfter).toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
      dayName: 'Monday',
    });
  });

  it('resolves this Sunday and next Monday', async () => {
    // Saturday Aug 8 → this Sunday is Aug 9; next Monday is Aug 10
    const thisSunday = await resolve('this Sunday');
    expect(thisSunday).toMatchObject({ success: true, resolvedDate: '2026-08-09' });
    const nextMonday = await resolve('next Monday');
    expect(nextMonday).toMatchObject({ success: true, resolvedDate: '2026-08-10' });
  });

  it('resolves August 10 to the upcoming clinic date', async () => {
    const result = await resolve('August 10');
    expect(result).toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
  });

  it('resolves December 29 without a year against Asia/Dhaka late December 2026', async () => {
    const lateDecemberUtc = new Date('2026-12-28T12:00:00.000Z');
    const lateDecemberTime = new OrganizationTimeService(
      prisma as never,
      new FixedClock(lateDecemberUtc),
    );
    const lateDecemberService = new RelativeDateService(
      lateDecemberTime,
      new FixedClock(lateDecemberUtc),
    );
    const result = await lateDecemberService.resolveExpression({
      organizationSlug: 'carepoint-clinic',
      expression: 'December 29',
      allowReferenceOverride: true,
      referenceUtc: lateDecemberUtc.toISOString(),
    });
    expect(result).toMatchObject({
      success: true,
      resolvedDate: '2026-12-29',
    });
  });

  it('keeps explicit ISO dates unchanged', async () => {
    const result = await resolve('2026-08-10');
    expect(result).toMatchObject({ success: true, resolvedDate: '2026-08-10' });
  });

  it('requires clarification for ambiguous expressions', async () => {
    const slash = await resolve('10/08');
    expect(slash).toMatchObject({ success: false, clarificationRequired: true });
    const weekend = await resolve('next weekend');
    expect(weekend).toMatchObject({ success: false, clarificationRequired: true });
  });

  it('rejects past explicit ISO dates for booking', async () => {
    const result = await resolve('2026-08-01');
    expect(result).toMatchObject({
      success: false,
      pastDate: true,
    });
  });

  it('resolves next Sunday after a Saturday reference', async () => {
    const result = await resolve('next Sunday');
    expect(result).toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
      dayName: 'Sunday',
    });
  });

  it('resolves Bangla relative dates, digits, months, and spoken dates', async () => {
    await expect(resolve('আজ')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-08',
    });
    await expect(resolve('কাল')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('আমি কাল।')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('আগামীকাল')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('আগামীকালকে আমি চাইতেছি')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('পরশু')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
    await expect(resolve('আগামী সোমবার')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
    await expect(resolve('দুই দিন পর')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
    await expect(resolve('২ দিন পর')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
    await expect(resolve('দোসরা জানুয়ারি')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2027-01-02',
    });
    await expect(resolve('২ জানুয়ারি')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2027-01-02',
    });
    await expect(resolve('জানুয়ারির দোসরা')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2027-01-02',
    });
    await expect(resolve('tomorrow')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('next day')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-09',
    });
    await expect(resolve('day after tomorrow')).resolves.toMatchObject({
      success: true,
      resolvedDate: '2026-08-10',
    });
  });

  it('rolls Bangla January dates into the next year and rejects explicit past years', async () => {
    const lateDecemberUtc = new Date('2026-12-28T12:00:00.000Z');
    const lateDecemberTime = new OrganizationTimeService(
      prisma as never,
      new FixedClock(lateDecemberUtc),
    );
    const lateDecemberService = new RelativeDateService(
      lateDecemberTime,
      new FixedClock(lateDecemberUtc),
    );
    const rolled = await lateDecemberService.resolveExpression({
      organizationSlug: 'carepoint-clinic',
      expression: 'দোসরা জানুয়ারি',
      allowReferenceOverride: true,
      referenceUtc: lateDecemberUtc.toISOString(),
    });
    expect(rolled).toMatchObject({
      success: true,
      resolvedDate: '2027-01-02',
    });
    const past = await lateDecemberService.resolveExpression({
      organizationSlug: 'carepoint-clinic',
      expression: 'দোসরা জানুয়ারি ২০২৬',
      allowReferenceOverride: true,
      referenceUtc: lateDecemberUtc.toISOString(),
    });
    expect(past).toMatchObject({
      success: false,
      pastDate: true,
    });
  });
});
