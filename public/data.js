/* All people, clinics, counties and numbers below are invented for the prototype. */
window.PL_DATA = {
  examples: [
    { label: "Delivery driver, 64 hours", text: "I drove a delivery truck 64 hours in November and made $480. I'm 41 and nothing else applies to me." },
    { label: "Back pain, no note", text: "I'm 47 and my back hurts so bad I can't lift much. I worked 30 hours this month. I never got a diagnosis and have no paperwork from a doctor. No kids, not a caregiver, no benefits." },
    { label: "Caring for a neighbor", text: "I'm 27. I help an elderly disabled neighbor with shopping and rides about 30 hours a month. He's not family and I don't live with him. I also worked 20 hours at a hardware store." },
    { label: "Hospital stay", text: "I'm 36. I was in the hospital 12 days this month for surgery and worked 30 hours the rest of the month." },
    { label: "Two kids under 11", text: "I'm 34 with two kids, 7 and 10. I did about 20 hours of cash yard work this month." }
  ],
  fields: [
    ["age", "Age", "number"],
    ["hoursWork", "Hours of paid work this month", "number"],
    ["hoursService", "Hours volunteering", "number"],
    ["hoursProgram", "Hours in a job training or work program", "number"],
    ["income", "Money earned this month ($)", "number"],
    ["pregnantOrPostpartum", "Pregnant, or had a baby in the past year", "tri"],
    ["childUnder14Caretaker", "Care for a child 13 or younger", "tri"],
    ["formerFoster", "In foster care at 18 and under 26", "tri"],
    ["americanIndian", "American Indian or Alaska Native", "tri"],
    ["veteran100", "Veteran with 100% VA disability rating", "tri"],
    ["snapOrTanf", "Household gets SNAP or you meet TANF work rules", "tri"],
    ["sudTreatment", "In a drug or alcohol treatment program", "tri"],
    ["incarcerated3mo", "In jail or prison in the past 3 months", "tri"],
    ["educationHalfTime", "In school at least half-time", "tri"],
    ["frail", "Health condition that limits work", "frail"],
    ["inpatientDays", "Days in a hospital or care facility this month", "number"]
  ],
  providers: [
    { id: 1, name: "Dr. A. Okafor, MD", kind: "Psychiatry", out: "bad", res: "Disconnected number", verified: false,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nRecording: The number you have dialed is not in service.\nAgent: (waits, retries once, same message)\nLogged: number disconnected. Listing is wrong." },
    { id: 2, name: "Pine Hollow Behavioral Health", kind: "Clinic", out: "bad", res: "Not taking Medicaid", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nFront desk: Sure.\nAgent: Is the number for Pine Hollow Behavioral Health correct, and are you taking new patients with Medicaid?\nFront desk: Right number. We stopped taking Medicaid last year.\nAgent: Thank you. Last question, is there any opening for a patient with other coverage?\nFront desk: Not through March.\nLogged: right number, no Medicaid, verified." },
    { id: 3, name: "R. Lindqvist, NP", kind: "Psychiatric NP", out: "bad", res: "Retired", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nOffice: This is the Lindqvist office. She retired in the spring.\nAgent: Thank you. Is anyone else in the practice taking Medicaid patients?\nOffice: No, she was the only one.\nLogged: retired, verified." },
    { id: 4, name: "Dr. S. Brandt, MD", kind: "Psychiatry", out: "bad", res: "No answer after 2 tries", verified: false,
      script: "Agent: (rings 8 times, no voicemail, no menu)\nAgent: (second try an hour later, same)\nLogged: no answer. Not counted as verified." },
    { id: 5, name: "Cedar Valley Counseling", kind: "Counseling", out: "mid", res: "Counseling only, no prescriber", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nFront desk: Go ahead.\nAgent: Are you taking new Medicaid patients, and is there a prescriber?\nFront desk: We take Medicaid for therapy. We don't have anyone who prescribes.\nLogged: counseling only, verified." },
    { id: 6, name: "Dr. M. Haldane, MD", kind: "Psychiatry", out: "mid", res: "Taking Medicaid, waitlist 14 weeks", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nFront desk: Yes.\nAgent: Is Dr. Haldane taking new Medicaid patients, and what is the next opening?\nFront desk: Yes, Medicaid is fine. The next new-patient visit is about fourteen weeks out.\nLogged: accepting, 14 weeks, verified." },
    { id: 7, name: "Riverbend Family Health", kind: "Primary care", out: "bad", res: "Phone menu, no person reached", verified: false,
      script: "Agent: (menu) Press 1 for appointments, 2 for billing...\nAgent: (presses 1) Please leave a message.\nAgent: (does not leave patient details; second try gives the same result)\nLogged: no person reached. Not verified." },
    { id: 8, name: "Dr. T. Nwosu, MD", kind: "Psychiatry", out: "bad", res: "Asked for a person, call ended", verified: false,
      script: "Office: Is this a robot? I want to talk to a person.\nAgent: Understood. Thank you for your time.\nLogged: asked for a person, call ended politely. Not verified, no further calls to this number." },
    { id: 9, name: "Great Plains Telepsychiatry", kind: "Telehealth", out: "ok", res: "Taking Medicaid, opening in 9 days", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nIntake: Sure.\nAgent: Do you see Medicaid patients who live in this county by video, and what is the next opening?\nIntake: Yes, by video, any state resident. Next intake is nine days out.\nLogged: accepting by video, 9 days, verified.\nNote: telehealth is outside the plan's listed network, so this result is the evidence used on the Prove it tab." },
    { id: 10, name: "St. Anne's Hospital Outpatient", kind: "Hospital clinic", out: "mid", res: "Referral from primary care needed", verified: true,
      script: "Agent: I'm an automated assistant calling for a patient. May I ask three quick questions?\nScheduler: Outpatient psychiatry requires a referral from a primary care provider first.\nAgent: Is the clinic taking Medicaid, and how long after a referral?\nScheduler: Yes. About six weeks after the referral arrives.\nLogged: referral required, ~6 weeks, verified." }
  ],
  counties: [
    ["Alder", 31, 6], ["Birch", 14, 2], ["Cedar", 22, 11], ["Dunmore", 9, 1],
    ["Elk", 27, 14], ["Fairmont", 12, 7], ["Garnet", 18, 3], ["Harlan", 6, 4],
    ["Iron", 40, 24], ["Juniper", 11, 1], ["Kestrel", 15, 8], ["Larch", 33, 26]
  ],
  threshold: 10
};
