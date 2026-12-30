// Groups jobs by the kind of work, from the English post names we checked. Used only when the site is built.
/** id, name, words in a post name that put it in this group, words that keep it out. */
const RULES = [
  ["clerk", "Clerk, typist and office assistant", /clerk|typist|stenograph|office assistant|junior assistant|secretarial assistant|administrative assistant|executive assistant|division assistant|data entry|computer operator(?! and prog)|record keeper|assistant grade|junior associate|store ?keeper|store assistant|^assistant$|attendance|bill collector|ro[zj]gar sahayak|(personal|confidential|supply) assistant|operator \(computer\)|customer care|secretary to the vice/i, /^technician/i],
  ["police", "Police, guard and jail", /constable|(?<!revenue )sub-inspector|jail|warder|platoon|security (guard|inspector|officer)|night guard|chowkidar|superintendent of police|sipahi|uniformed posts|deputy commandant|security assistant|fire alarm/i, /non-uniformed/i],
  ["engineer", "Engineer", /engineer(?!ing (branch )?apprentice)|engineering branch|electrical branch|communication branch|naval constructor|executive trainee \((chemical|instrument|electrical|mechanical)/i, /apprentice/i],
  ["technician", "Technician and ITI trades", /technician|fitter|electrician|water operator|pump operator|(chief|senior) operator|operator \((production|grade)|gauge reader|work superintendent|welder|machinist|turner|plumber|mechanic\b|wireman|draughtsman|draftsman|iti\b|trade apprentice|plant assistant|operator trainee|maintainer|painter|carpenter|workshop|operator \(chemical|plant operator|boiler operator|maintenance assistant|technical person|technical (assistant|supervisor|co-?ordinator)/i, /laborator|lab |x-ray|ecg|anaesthesia|nurse|physio|library|hospital|forensic|theatre/i],
  ["nurse", "Nurse, pharmacist and health worker", /nurs|\banm\b|pharmacist|laboratory technician|lab(oratory)? (assistant|technician)|medical lab|x-ray|radiograph|ecg|theatre assistant|physiotherap|dresser|health (assistant|officer|visitor|worker|inspector|educator)|multipurpose worker|multi rehab|tb lab|treatment supervisor|therapeutic|hospital worker|ward aaya|para-medical|dispenser|audiolog|speech language/i, /veterinary|sheep/i],
  ["doctor", "Doctor", /medical officer|medical specialist|doctor|dental surgeon|surgeon|(senior|junior) resident|dermatologist|physician|psychiatrist|radiologist/i, /para-medical|veterinary/i],
  ["teacher", "Teacher and instructor", /teacher|lecturer|tutor|professor|instructor|coach|training officer|physical education|resource person|\bdean\b|guest faculty|course mentor/i, /^$/],
  ["accounts", "Accounts and finance", /account|audit|financ|cashier|risk|actuar|b\.com/i, /^$/],
  ["law", "Law and court", /legal|\blaw\b|prosecut|process server|transcriptor|judge|probation|magistrate|advocate|judicial member|ombudsperson/i, /^$/],
  ["it", "Computer and IT", /programmer|software|\bit\b|information technology|systems engineer|developer|data analyst|application analyst|computer (networking|hardware|science)|informatics|computer operator and prog|copa|estate tech|cyber security|ai\/ml/i, /^$/],
  ["driver", "Driver and conductor", /driver|conductor|despatch rider/i, /^$/],
  ["helper", "Peon, helper and Group D", /peon|multi[- ]tasking|\bmts\b|attendant|helper|orderly|sweeper|sanitary|grade-iv|level 1|bearer|ward aaya|class iv|chowkidar|group d|\bcook\b|cleaner|cleaning worker|kotwal|pourakarmika/i, /^technician|attendant operator/i],
  ["field", "Farming, forest and animals", /agricultur|forest|veterinary|horticultur|fisher|animal|livestock|flock|sericulture|plant protection|agrotech|naturalist|field assistant|animal keeper/i, /^draughtsman|^surveyor|corporat/i],
  ["science", "Science and research", /scientific|scientist|research (assistant|associate)|project technical support|lab or field assistant|project ass(ociate|istant)|geologist|chemist|statistical|laboratory (intern|assistant)|forensic|physicist|market research|research fellow|biodiversity|questioned documents|project fellow|field investigator/i, /^$/],
  ["social", "Social work and child care", /social worker|case worker|counsellor|welfare|child|district coordinator|block (programme )?coordinator|place of safety|vikas mitra|block fellow|support person|anganwadi|peer support/i, /career/i],
  ["officer", "Officer and manager", /\bofficer\b|manager|collector|tehsildar|registrar|administrative services|executive branch|management trainee|assistant director|rajbhasha|consultant|program(me)? (executive|director)|royalty inspector|translator|young professional|company secretary|motor vehicle inspector|librarian|library supervisor|planner|planning expert|(water|specification|waste|promotion|evaluation) expert|programme (coordinator|associate)|safety coordinator|managing director|^director\b/i, /medical officer|para-|health officer|security officer|bill collector/i],
];
export const WORK = [...RULES.map(([id, name]) => [id, name]), ["apprentice", "Apprentice"], ["walkin", "Walk-in interview"]];

/** The groups a checked job belongs to. Pass the job in English. */
export function workOf(job) {
  const names = [job.title, ...(job.posts || []).map((p) => p.name)];
  const ids = RULES.filter(([, , yes, no]) => names.some((n) => yes.test(n) && !no.test(n))).map(([id]) => id);
  if (/apprentice/i.test(job.kind || "") || names.some((n) => /apprentice/i.test(n))) ids.push("apprentice");
  if (/walk-?in/i.test([job.title, job.opensNote, job.closesNote].join(" "))) ids.push("walkin");
  return ids;
}

/** The group that holds most of a job's seats. */
export function mainWork(job) {
  const n = new Map();
  for (const p of job.posts || []) for (const w of workOf({ title: "", posts: [p] })) n.set(w, (n.get(w) || 0) + (p.vacancies || 1));
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || workOf(job)[0] || "";
}
