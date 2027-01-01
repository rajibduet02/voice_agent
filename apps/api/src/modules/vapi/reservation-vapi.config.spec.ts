import {
  HOTEL_BN_PROMPT,
  HOTEL_EN_PROMPT,
  RESTAURANT_BN_PROMPT,
  RESTAURANT_EN_PROMPT,
} from './reservation-vapi.config';
import {
  ASSISTANT_SYSTEM_PROMPT,
  BANGLA_CLINIC_END_CALL_RULES,
} from './vapi-assistant.config';

describe('automatic call termination prompts', () => {
  it('tells every English assistant to end the call after a confirmed booking', () => {
    for (const prompt of [ASSISTANT_SYSTEM_PROMPT, RESTAURANT_EN_PROMPT, HOTEL_EN_PROMPT]) {
      expect(prompt).toContain('immediately use the endCall tool');
      expect(prompt).toContain('Do not wait for the caller to say goodbye');
      expect(prompt).toContain('Never use endCall before the booking tool confirms success');
      expect(prompt).not.toContain('ask if the caller needs anything else');
    }
  });

  it('tells every Bangla assistant to say goodbye and end the call after success', () => {
    for (const prompt of [BANGLA_CLINIC_END_CALL_RULES, RESTAURANT_BN_PROMPT, HOTEL_BN_PROMPT]) {
      expect(prompt).toContain('endCall');
      expect(prompt).toContain('বিদায়ের অডিও শেষ হলে সঙ্গে সঙ্গে endCall');
      expect(prompt).not.toContain('আর কিছু লাগবে কিনা জিজ্ঞেস করুন');
    }
  });
});
