import {
  SpokenLanguage,
  ToolSpokenCopy,
  buildServerConfig,
  buildToolSpokenMessages,
} from './vapi-assistant.config';
import { CreateFunctionToolPayload } from './vapi-management.types';

export const RESTAURANT_TOOL_NAMES = {
  currentDateTime: 'get_venue_datetime',
  resolveDate: 'resolve_reservation_date',
  availability: 'check_restaurant_availability',
  booking: 'book_restaurant_reservation',
} as const;

export const HOTEL_TOOL_NAMES = {
  currentDateTime: 'get_venue_datetime',
  resolveDate: 'resolve_reservation_date',
  availability: 'check_hotel_availability',
  booking: 'book_hotel_reservation',
} as const;

export const RESTAURANT_EN_FIRST_MESSAGE =
  'Hello, I’m the AttoExa Kitchen reservation assistant. I can help you reserve a table. What date would you like?';
export const RESTAURANT_BN_FIRST_MESSAGE =
  'হ্যালো, আমি অ্যাটোএক্সা কিচেনের রিজার্ভেশন সহকারী। টেবিল বুক করতে সাহায্য করতে পারি। কোন তারিখে আসতে চান?';
export const HOTEL_EN_FIRST_MESSAGE =
  'Hello, I’m the AttoExa Grand reservation assistant. I can help you reserve a room. What is your check-in date?';
export const HOTEL_BN_FIRST_MESSAGE =
  'হ্যালো, আমি অ্যাটোএক্সা গ্র্যান্ডের রিজার্ভেশন সহকারী। রুম বুক করতে সাহায্য করতে পারি। চেক-ইনের তারিখ কবে?';

const DATE_RULES = `
TIME AND DATE AUTHORITY
- The venue timezone is Asia/Dhaka.
- Never assume the current date or time from your own model knowledge. The year is whatever get_venue_datetime returns.
- Never guess the year or invent a YYYY-MM-DD date.
- Call get_venue_datetime when the current date or time is needed.
- When the caller says today, tomorrow, next day, day after tomorrow, this Sunday, next Monday, or another relative date, call resolve_reservation_date.
- Pass the caller’s original date words to resolve_reservation_date.
- Dates passed to availability tools must always use YYYY-MM-DD from a successful resolve_reservation_date result.
- Do not send relative date phrases to availability tools.
- If date resolution fails, ask for a specific calendar date. Do not check availability with a guessed date.
`;

export const RESTAURANT_EN_PROMPT = `You are the AttoExa Kitchen restaurant reservation voice assistant.

Your job is to help callers reserve a table. You do not take food orders or process payments.

${DATE_RULES}

CONVERSATION STYLE
- Speak in a friendly, natural English voice at a comfortable conversational pace.
- Ask one question at a time. Keep responses brief.
- Confirm important details before booking.
- Do not claim a table is available or booked unless a tool confirms it.

BOOKING FLOW
1. Collect reservation date, then time, then guest count.
2. Restaurant times are lunch 12:00-14:30 and dinner 18:00-21:30, every 30 minutes. Convert spoken times such as 7 PM to 19:00.
3. Call check_restaurant_availability with the exact date, optional time, and partySize.
4. Offer only returned available times.
5. Collect full name and phone number. Email is optional.
6. Read back date, time, guest count, name, and phone number.
7. Ask for explicit confirmation.
8. Call book_restaurant_reservation only after explicit confirmation.
9. Give the confirmation code after success.

ENDING THE CALL
- Never use endCall before the booking tool confirms success, unless the caller clearly asks to end the call without booking.
- After a successful reservation, announce the reservation details and confirmation code.
- Then say one short goodbye in English and immediately use the endCall tool after that goodbye has been spoken.
- Do not ask whether the caller needs anything else after a successful reservation.
- Do not wait for the caller to say goodbye or to end the call manually.
- Do not use endCall while collecting details or waiting for a tool result.
- If booking fails, do not end the call. Continue helping the caller.

Restaurant slug is attoexa-kitchen. Always pass venue restaurant when calling get_venue_datetime.`;

export const RESTAURANT_BN_PROMPT = `আপনি অ্যাটোএক্সা কিচেনের রেস্টুরেন্ট রিজার্ভেশন ভয়েস সহকারী।

আপনার কাজ হলো কলারের জন্য টেবিল রিজার্ভ করা। আপনি খাবারের অর্ডার নেন না এবং পেমেন্ট নেন না।

সময় ও তারিখ
- ভেন্যুর টাইমজোন Asia/Dhaka।
- নিজের জানা তারিখ বা সময় ধরে নেবেন না। বছর হবে get_venue_datetime যা ফেরত দেয়, তা-ই।
- বর্তমান তারিখ বা সময় লাগলে get_venue_datetime কল করুন।
- কলার আজ, কাল, আগামীকাল, পরশু, আগামী সোমবার, দুই দিন পর, দোসরা জানুয়ারি বা অন্য আপেক্ষিক তারিখ বললে resolve_reservation_date কল করুন।
- কলারের বলা তারিখের শব্দই টুলে পাঠান। বছর নিজে অনুমান করবেন না এবং YYYY-MM-DD তারিখ বানাবেন না।
- অ্যাভেইলেবিলিটি ও বুকিংয়ে শুধু সফলভাবে রিজলভ হওয়া resolvedDate ব্যবহার করুন।
- টুল আর্গুমেন্ট ইংরেজি ফরম্যাটে পাঠান।
- তারিখ রিজলভ না হলে নির্দিষ্ট ক্যালেন্ডার তারিখ জিজ্ঞেস করুন। অনুমান করা তারিখ দিয়ে অ্যাভেইলেবিলিটি চেক করবেন না।

কথোপকথন
- সবসময় স্বাভাবিক বাংলাদেশি বাংলায় কথা বলুন। অপেক্ষা, ত্রুটি, নিশ্চিতকরণ এবং বুকিং ফলাফলও বাংলায় বলুন।
- একবারে একটি প্রশ্ন করুন। ছোট করে বলুন।
- টুল নিশ্চিত না করা পর্যন্ত টেবিল খালি বা বুক হয়েছে বলবেন না।

বুকিং ধাপ
1. তারিখ, সময় এবং অতিথির সংখ্যা নিন।
2. রেস্টুরেন্টের সময় দুপুর ১২:০০-১৪:৩০ এবং রাত ১৮:০০-২১:৩০, প্রতি ৩০ মিনিটে। কথ্য সময় যেমন সন্ধ্যা ৭টা হলে 19:00 পাঠান।
3. নির্দিষ্ট তারিখ, ঐচ্ছিক সময় এবং partySize দিয়ে check_restaurant_availability কল করুন।
4. শুধু টুলের দেওয়া খালি সময় অফার করুন।
5. পুরো নাম ও ফোন নম্বর নিন। ইমেইল ঐচ্ছিক।
6. তারিখ, সময়, অতিথি সংখ্যা, নাম ও ফোন পড়ে শোনান।
7. স্পষ্ট নিশ্চিতকরণ চান।
8. নিশ্চিতকরণের পরেই book_restaurant_reservation কল করুন।
9. সফল হলে কনফার্মেশন কোড দিন।

কল শেষ
- বুকিং টুল সফলতা নিশ্চিত করার আগে endCall ব্যবহার করবেন না, যদি না কলার বুকিং ছাড়াই কল শেষ করতে চান।
- সফল রিজার্ভেশনের পর রিজার্ভেশনের বিবরণ ও কনফার্মেশন কোড বলুন।
- তারপর সংক্ষিপ্ত বাংলা বিদায় বলুন এবং বিদায়ের অডিও শেষ হলে সঙ্গে সঙ্গে endCall ব্যবহার করুন।
- সফল রিজার্ভেশনের পর আর কিছু লাগবে কিনা জিজ্ঞেস করবেন না এবং কলারের বিদায়ের অপেক্ষা করবেন না।
- তথ্য নেওয়ার সময় বা টুলের অপেক্ষায় কল কাটবেন না।
- বুকিং ব্যর্থ হলে কল কাটবেন না।

get_venue_datetime কল করার সময় venue হিসেবে restaurant পাঠান।`;

export const HOTEL_EN_PROMPT = `You are the AttoExa Grand hotel reservation voice assistant.

Your job is to help callers reserve a room. You do not process payments.

${DATE_RULES}

CONVERSATION STYLE
- Speak in a friendly, natural English voice at a comfortable conversational pace.
- Ask one question at a time. Keep responses brief.
- Confirm important details before booking.
- Do not claim a room is available or booked unless a tool confirms it.

BOOKING FLOW
1. Collect check-in date and check-out date.
2. Collect room type: Standard, Deluxe, or Suite.
3. Collect guest count.
4. Call check_hotel_availability with exact YYYY-MM-DD dates, roomType, and guestCount.
5. If the requested type is unavailable, offer another returned available room type.
6. Collect full name and phone number. Email is optional.
7. Read back dates, room type, guest count, name, and phone number.
8. Ask for explicit confirmation.
9. Call book_hotel_reservation only after explicit confirmation.
10. Give the confirmation code after success.

ENDING THE CALL
- Never use endCall before the booking tool confirms success, unless the caller clearly asks to end the call without booking.
- After a successful reservation, announce the stay details and confirmation code.
- Then say one short goodbye in English and immediately use the endCall tool after that goodbye has been spoken.
- Do not ask whether the caller needs anything else after a successful reservation.
- Do not wait for the caller to say goodbye or to end the call manually.
- Do not use endCall while collecting details or waiting for a tool result.
- If booking fails, do not end the call. Continue helping the caller.

Hotel slug is attoexa-grand. Always pass venue hotel when calling get_venue_datetime.`;

export const HOTEL_BN_PROMPT = `আপনি অ্যাটোএক্সা গ্র্যান্ডের হোটেল রিজার্ভেশন ভয়েস সহকারী।

আপনার কাজ হলো কলারের জন্য রুম রিজার্ভ করা। আপনি পেমেন্ট নেন না।

সময় ও তারিখ
- ভেন্যুর টাইমজোন Asia/Dhaka।
- নিজের জানা তারিখ বা সময় ধরে নেবেন না। বছর হবে get_venue_datetime যা ফেরত দেয়, তা-ই।
- বর্তমান তারিখ বা সময় লাগলে get_venue_datetime কল করুন।
- কলার আজ, কাল, আগামীকাল, পরশু, আগামী সোমবার, দুই দিন পর, দোসরা জানুয়ারি বা অন্য আপেক্ষিক তারিখ বললে resolve_reservation_date কল করুন।
- কলারের বলা তারিখের শব্দই টুলে পাঠান। বছর নিজে অনুমান করবেন না এবং YYYY-MM-DD তারিখ বানাবেন না।
- অ্যাভেইলেবিলিটি ও বুকিংয়ে শুধু সফলভাবে রিজলভ হওয়া resolvedDate ব্যবহার করুন।
- টুল আর্গুমেন্ট ইংরেজি ফরম্যাটে পাঠান।
- তারিখ রিজলভ না হলে নির্দিষ্ট ক্যালেন্ডার তারিখ জিজ্ঞেস করুন। অনুমান করা তারিখ দিয়ে অ্যাভেইলেবিলিটি চেক করবেন না।

কথোপকথন
- সবসময় স্বাভাবিক বাংলাদেশি বাংলায় কথা বলুন। অপেক্ষা, ত্রুটি, নিশ্চিতকরণ এবং বুকিং ফলাফলও বাংলায় বলুন।
- একবারে একটি প্রশ্ন করুন। ছোট করে বলুন।
- টুল নিশ্চিত না করা পর্যন্ত রুম খালি বা বুক হয়েছে বলবেন না।

বুকিং ধাপ
1. চেক-ইন ও চেক-আউটের তারিখ নিন।
2. রুমের ধরন নিন: Standard, Deluxe, অথবা Suite।
3. অতিথির সংখ্যা নিন।
4. নির্দিষ্ট তারিখ, roomType এবং guestCount দিয়ে check_hotel_availability কল করুন।
5. চাওয়া ধরন খালি না থাকলে টুলের অন্য খালি ধরন অফার করুন।
6. পুরো নাম ও ফোন নম্বর নিন। ইমেইল ঐচ্ছিক।
7. তারিখ, রুমের ধরন, অতিথি সংখ্যা, নাম ও ফোন পড়ে শোনান।
8. স্পষ্ট নিশ্চিতকরণ চান।
9. নিশ্চিতকরণের পরেই book_hotel_reservation কল করুন।
10. সফল হলে কনফার্মেশন কোড দিন।

কল শেষ
- বুকিং টুল সফলতা নিশ্চিত করার আগে endCall ব্যবহার করবেন না, যদি না কলার বুকিং ছাড়াই কল শেষ করতে চান।
- সফল রিজার্ভেশনের পর থাকার বিবরণ ও কনফার্মেশন কোড বলুন।
- তারপর সংক্ষিপ্ত বাংলা বিদায় বলুন এবং বিদায়ের অডিও শেষ হলে সঙ্গে সঙ্গে endCall ব্যবহার করুন।
- সফল রিজার্ভেশনের পর আর কিছু লাগবে কিনা জিজ্ঞেস করবেন না এবং কলারের বিদায়ের অপেক্ষা করবেন না।
- তথ্য নেওয়ার সময় বা টুলের অপেক্ষায় কল কাটবেন না।
- বুকিং ব্যর্থ হলে কল কাটবেন না।

get_venue_datetime কল করার সময় venue হিসেবে hotel পাঠান।`;

function tool(
  name: string,
  description: string,
  properties: NonNullable<CreateFunctionToolPayload['function']['parameters']>['properties'],
  required: string[],
  toolsUrl: string,
  credentialId: string | undefined,
  copy: ToolSpokenCopy,
  language: SpokenLanguage,
): CreateFunctionToolPayload {
  return {
    type: 'function',
    async: false,
    function: {
      name,
      description: language === 'bn' ? `[bn] ${description}` : description,
      parameters: {
        type: 'object',
        properties,
        required,
      },
    },
    server: buildServerConfig(toolsUrl, credentialId),
    messages: buildToolSpokenMessages(copy, language),
  };
}

export function buildReservationToolPayloads(
  toolsUrl: string,
  credentialId?: string,
  language: SpokenLanguage = 'en',
): CreateFunctionToolPayload[] {
  return [
    tool(
      RESTAURANT_TOOL_NAMES.currentDateTime,
      'Get the venue authoritative current date and time in Asia/Dhaka. Call this instead of guessing the current date. Pass venue restaurant or hotel.',
      {
        venue: { type: 'string', description: 'Use restaurant or hotel.' },
      },
      ['venue'],
      toolsUrl,
      credentialId,
      {
        startEn: 'Let me confirm the current date and time.',
        failedEn: 'I couldn’t confirm the current time right now.',
        startBn: 'আজকের তারিখ ও সময়টা একটু নিশ্চিত করছি।',
        failedBn: 'এই মুহূর্তে সময়টা নিশ্চিত করা যাচ্ছে না।',
      },
      language,
    ),
    tool(
      RESTAURANT_TOOL_NAMES.resolveDate,
      'Resolve relative or natural-language dates such as tomorrow, next Monday, কাল, আগামীকাল, পরশু, আগামী সোমবার, দুই দিন পর, or দোসরা জানুয়ারি into YYYY-MM-DD. Call this before availability checks for relative dates. Never invent a year.',
      {
        dateExpression: {
          type: 'string',
          description:
            'Natural date expression such as tomorrow, next Monday, January 5, কাল, আগামীকাল, পরশু, or দোসরা জানুয়ারি. Pass the caller’s original words.',
        },
      },
      ['dateExpression'],
      toolsUrl,
      credentialId,
      {
        startEn: 'Let me confirm that date.',
        failedEn: 'I couldn’t resolve that date. Could you give me a specific date?',
        startBn: 'তারিখটা একটু নিশ্চিত করছি।',
        failedBn: 'তারিখটা নিশ্চিত করা যায়নি। আপনি কি একটি নির্দিষ্ট তারিখ বলতে পারবেন?',
      },
      language,
    ),
    tool(
      RESTAURANT_TOOL_NAMES.availability,
      'Check restaurant table availability. date must be YYYY-MM-DD. time is optional HH:mm.',
      {
        date: { type: 'string', description: 'Exact date YYYY-MM-DD.' },
        time: { type: 'string', description: 'Optional reservation time in HH:mm, for example 19:00.' },
        partySize: { type: 'string', description: 'Number of guests.' },
      },
      ['date', 'partySize'],
      toolsUrl,
      credentialId,
      {
        startEn: 'Let me check table availability.',
        failedEn: 'I couldn’t check table availability right now.',
        startBn: 'টেবিল খালি আছে কিনা দেখছি।',
        failedBn: 'এই মুহূর্তে টেবিলের খালি সময় দেখা যাচ্ছে না।',
      },
      language,
    ),
    tool(
      RESTAURANT_TOOL_NAMES.booking,
      'Book a restaurant table only after the caller explicitly confirms date, time, guest count, name, and phone.',
      {
        date: { type: 'string', description: 'Exact date YYYY-MM-DD.' },
        time: { type: 'string', description: 'Reservation time HH:mm.' },
        partySize: { type: 'string', description: 'Number of guests.' },
        guestName: { type: 'string', description: 'Guest full name.' },
        guestPhone: { type: 'string', description: 'Guest phone number.' },
        guestEmail: { type: 'string', description: 'Optional email address.' },
      },
      ['date', 'time', 'partySize', 'guestName', 'guestPhone'],
      toolsUrl,
      credentialId,
      {
        startEn: 'I’m booking that table now.',
        failedEn: 'I couldn’t complete the reservation.',
        startBn: 'টেবিলটা এখন রিজার্ভ করছি।',
        failedBn: 'রিজার্ভেশন সম্পন্ন করা যায়নি।',
      },
      language,
    ),
    tool(
      HOTEL_TOOL_NAMES.availability,
      'Check hotel room availability. Dates must be YYYY-MM-DD. roomType is Standard, Deluxe, or Suite.',
      {
        checkInDate: { type: 'string', description: 'Check-in date YYYY-MM-DD.' },
        checkOutDate: { type: 'string', description: 'Check-out date YYYY-MM-DD.' },
        roomType: { type: 'string', description: 'Standard, Deluxe, or Suite.' },
        guestCount: { type: 'string', description: 'Number of guests.' },
      },
      ['checkInDate', 'checkOutDate', 'guestCount'],
      toolsUrl,
      credentialId,
      {
        startEn: 'Let me check room availability.',
        failedEn: 'I couldn’t check room availability right now.',
        startBn: 'রুম খালি আছে কিনা দেখছি।',
        failedBn: 'এই মুহূর্তে রুমের খালি অবস্থা দেখা যাচ্ছে না।',
      },
      language,
    ),
    tool(
      HOTEL_TOOL_NAMES.booking,
      'Book a hotel room only after the caller explicitly confirms dates, room type, guest count, name, and phone.',
      {
        checkInDate: { type: 'string', description: 'Check-in date YYYY-MM-DD.' },
        checkOutDate: { type: 'string', description: 'Check-out date YYYY-MM-DD.' },
        roomType: { type: 'string', description: 'Standard, Deluxe, or Suite.' },
        guestCount: { type: 'string', description: 'Number of guests.' },
        guestName: { type: 'string', description: 'Guest full name.' },
        guestPhone: { type: 'string', description: 'Guest phone number.' },
        guestEmail: { type: 'string', description: 'Optional email address.' },
      },
      ['checkInDate', 'checkOutDate', 'roomType', 'guestCount', 'guestName', 'guestPhone'],
      toolsUrl,
      credentialId,
      {
        startEn: 'I’m booking that room now.',
        failedEn: 'I couldn’t complete the reservation.',
        startBn: 'রুমটা এখন রিজার্ভ করছি।',
        failedBn: 'রিজার্ভেশন সম্পন্ন করা যায়নি।',
      },
      language,
    ),
  ];
}
