/* ProofLine rules database and decision engine.
 * Rule text is paraphrased from the Medicaid community engagement interim final rule,
 * 91 Fed. Reg. (3 June 2026), printed pages 33363-33387. Page markers are approximate
 * where a marker fell inside a section. A language model never decides eligibility:
 * it only turns what a person says into the facts below. This engine decides, and
 * every outcome carries the rule entries it relied on.
 *
 * Facts use true / false / null. null means "not stated yet", never "no".
 */
(function (root) {
  const FR = "91 Fed. Reg.";
  const RULES = {
    NOT_APPLICABLE: { id: "NOT_APPLICABLE", title: "Outside the requirement", text: "People under 19, 65 or older, or enrolled in Medicare Part A or B are treated as compliant.", cite: FR + " 33363\u201364" },
    FOSTER:   { id: "FOSTER",   title: "Former foster youth", text: "Under 26, in foster care at 18 and enrolled in Medicaid while in foster care.", cite: FR + " 33365\u201366" },
    TRIBAL:   { id: "TRIBAL",   title: "American Indian or Alaska Native", text: "Defined by 42 CFR 447.51.", cite: FR + " 33366" },
    CHILD:    { id: "CHILD",    title: "Parent or caretaker of a dependent child", text: "A dependent child is 13 or under and relies on someone for care.", cite: FR + " 33369" },
    CAREGIVER:{ id: "CAREGIVER",title: "Family caregiver of a disabled person", text: "Qualifies if you live with the person, are a relative, or give at least 80 hours of help a month.", cite: FR + " 33370\u201371" },
    VETERAN:  { id: "VETERAN",  title: "Veteran with a 100 percent disability rating", text: "Includes a rating based on unemployability.", cite: FR + " 33372" },
    FRAIL:    { id: "FRAIL",    title: "Medically frail", text: "Includes disability, substance use disorder, a disabling mental disorder, and a serious or complex medical condition.", cite: FR + " 33373\u201376" },
    SNAP_TANF:{ id: "SNAP_TANF",title: "Meeting SNAP or TANF work rules", text: "Lives in a household that gets SNAP and is subject to at least one SNAP work rule, or complies with TANF work rules.", cite: FR + " 33377\u201378" },
    TREATMENT:{ id: "TREATMENT",title: "In drug or alcohol treatment", text: "Participating in a treatment and rehabilitation program. States may set a minimum.", cite: FR + " 33378" },
    PREGNANT: { id: "PREGNANT", title: "Pregnant or postpartum", text: "Pregnant, or entitled to postpartum coverage.", cite: FR + " 33378\u201379" },
    JAIL:     { id: "JAIL",     title: "Recently in a public institution", text: "Was an inmate of a public institution at any point in the prior 3 months.", cite: FR + " 33364" },
    HOURS:    { id: "HOURS",    title: "80 hours a month", text: "Work, community service or a work program, alone or combined, for at least 80 hours.", cite: FR + " 33370\u201371" },
    INCOME:   { id: "INCOME",   title: "Income equal to 80 hours", text: "$580 a month, which is federal minimum wage times 80 hours.", cite: FR + " 33363" },
    EDUCATION:{ id: "EDUCATION",title: "Education", text: "Enrolled in an educational program at least half-time.", cite: FR + " 33371" },
    H_INPATIENT:{ id: "H_INPATIENT", title: "Short-term hardship: inpatient care", text: "Only if the state adopted it. You must ask for it.", cite: FR + " 33379\u201387" },
    H_DISASTER: { id: "H_DISASTER",  title: "Short-term hardship: disaster county", text: "Only if the state adopted it. Applies without a request.", cite: FR + " 33386\u201387" },
    H_UNEMP:    { id: "H_UNEMP",     title: "Short-term hardship: high-unemployment county", text: "Only if the state adopted it and CMS approved it. Applies without a request.", cite: FR + " 33386\u201387" },
    H_TRAVEL:   { id: "H_TRAVEL",    title: "Short-term hardship: travel for medical care", text: "Only if the state adopted it. You must ask for it.", cite: FR + " 33379\u201387" }
  };

  // Plain-language screening questions, asked when a fact is still null.
  const QUESTIONS = {
    pregnantOrPostpartum: "Are you pregnant, or have you had a baby in the past year?",
    formerFoster: "Were you in foster care at age 18, and are you under 26?",
    americanIndian: "Are you American Indian or Alaska Native?",
    childUnder14Caretaker: "Do you care for a child who is 13 or younger?",
    disabledCaregiver: "Do you care for a family member or other person with a disability?",
    veteran100: "Are you a veteran with a 100 percent VA disability rating?",
    frail: "Do you have a disability or serious health condition that makes it hard to work, and do you have a doctor's note about it?",
    snapOrTanf: "Does your household get SNAP, or do you get TANF cash help?",
    sudTreatment: "Are you in a drug or alcohol treatment program?",
    incarcerated3mo: "Were you in jail or prison in the past three months?",
    hours: "About how many hours did you work, volunteer or do a work program this month?"
  };

  const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);

  function decide(f) {
    const used = [];
    const out = (status, why, extra) => Object.assign({ status, why, rules: used.map((k) => RULES[k]) }, extra || {});

    // 1. Outside the requirement
    if ((num(f.age) !== null && (f.age < 19 || f.age > 64)) || f.medicare === true) {
      used.push("NOT_APPLICABLE");
      return out("NOT_APPLICABLE", "This requirement does not apply to you.");
    }

    // 2. Exemptions that are definite
    const ex = [];
    if (f.pregnantOrPostpartum === true) ex.push(["PREGNANT", "you are pregnant or postpartum"]);
    if (f.formerFoster === true) ex.push(["FOSTER", "you are a former foster youth under 26"]);
    if (f.americanIndian === true) ex.push(["TRIBAL", "you are American Indian or Alaska Native"]);
    if (f.childUnder14Caretaker === true) ex.push(["CHILD", "you care for a child 13 or younger"]);
    const cg = f.disabledCaregiver;
    if (cg && typeof cg === "object" && (cg.lives === true || cg.relative === true || (num(cg.hours) !== null && cg.hours >= 80))) {
      ex.push(["CAREGIVER", "you care for a person with a disability and meet the living, family or 80-hour test"]);
    }
    if (f.veteran100 === true) ex.push(["VETERAN", "you are a veteran with a 100 percent rating"]);
    if (f.frail === "documented") ex.push(["FRAIL", "you have a qualifying medical condition on record"]);
    if (f.snapOrTanf === true) ex.push(["SNAP_TANF", "you meet SNAP or TANF work rules"]);
    if (f.sudTreatment === true) ex.push(["TREATMENT", "you are in a treatment program"]);
    if (f.incarcerated3mo === true) ex.push(["JAIL", "you were in a public institution in the past 3 months"]);
    if (ex.length) {
      ex.forEach(([k]) => used.push(k));
      return out("EXEMPT", "You may be exempt because " + ex.map((e) => e[1]).join(" and ") + ".", { needsAdvocateConfirm: true });
    }

    // 3. Meeting the requirement
    const parts = [num(f.hoursWork), num(f.hoursService), num(f.hoursProgram)];
    const total = parts.reduce((a, b) => a + (b || 0), 0);
    const anyHours = parts.some((p) => p !== null);
    if (anyHours && total >= 80) { used.push("HOURS"); return out("MEETS", "Your " + total + " hours meet the 80-hour rule.", { total }); }
    if (f.educationHalfTime === true) { used.push("EDUCATION"); return out("MEETS", "Being enrolled at least half-time meets the rule."); }
    if (num(f.income) !== null && f.income >= 580) { used.push("INCOME"); return out("MEETS", "Monthly income of $" + f.income + " meets the $580 rule."); }

    // 4. Possible, but a person must confirm
    const maybe = [];
    if (f.frail === "undocumented") { used.push("FRAIL"); maybe.push("a health condition may qualify you as medically frail, but there is nothing on record yet"); }
    if (num(f.inpatientDays) !== null && f.inpatientDays > 0) { used.push("H_INPATIENT"); maybe.push("a hospital stay may qualify for a short-term hardship exception if your state adopted one, and you must ask for it"); }
    if (f.disasterCounty === true) { used.push("H_DISASTER"); maybe.push("your county is under a disaster declaration, which may give a short-term exception if your state adopted it"); }
    if (f.highUnempCounty === true) { used.push("H_UNEMP"); maybe.push("your county has high unemployment, which may give a short-term exception if your state adopted it"); }
    if (f.medicalTravel === true) { used.push("H_TRAVEL"); maybe.push("travel for medical care may qualify for a short-term exception if your state adopted one, and you must ask for it"); }
    if (maybe.length) return out("ADVOCATE_REVIEW", "A person needs to check this: " + maybe.join("; ") + ".", { total });

    // 5. Missing facts: ask, never guess
    const missing = [];
    if (f.pregnantOrPostpartum == null) missing.push("pregnantOrPostpartum");
    if (f.formerFoster == null && !(num(f.age) !== null && f.age >= 26)) missing.push("formerFoster");
    if (f.americanIndian == null) missing.push("americanIndian");
    if (f.childUnder14Caretaker == null) missing.push("childUnder14Caretaker");
    if (cg == null) missing.push("disabledCaregiver");
    else if (typeof cg === "object" && cg.lives === false && cg.relative === false && num(cg.hours) === null) missing.push("disabledCaregiver");
    if (f.veteran100 == null) missing.push("veteran100");
    if (f.frail == null) missing.push("frail");
    if (f.snapOrTanf == null) missing.push("snapOrTanf");
    if (f.sudTreatment == null) missing.push("sudTreatment");
    if (f.incarcerated3mo == null) missing.push("incarcerated3mo");
    if (!anyHours && num(f.income) === null) missing.push("hours");
    if (missing.length) return out("NEED_INFO", "A few more answers are needed before anyone can say.", { missing, questions: missing.map((k) => QUESTIONS[k]) });

    // 6. Not meeting and no exemption found
    used.push("HOURS");
    return out("NOT_MEETING", "You are about " + (80 - total) + " hours short of 80 and no exemption was found.", { total, shortBy: 80 - total });
  }

  const api = { RULES, QUESTIONS, decide };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ProofLine = api;
})(typeof window !== "undefined" ? window : globalThis);
