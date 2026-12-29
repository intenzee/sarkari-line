// Every choice the form offers. The data file may only use these ids.
import { tr } from "./i18n.js";
export const CATEGORIES = [
  ["UR", "General (UR)"], ["OBC", "OBC (non-creamy layer)"], ["SC", "SC"], ["ST", "ST"], ["EWS", "EWS"],
];
export const GENDERS = [["F", "Female"], ["M", "Male"], ["T", "Transgender"]];

export const LEVELS = [
  ["below10", "Below 10th"], ["10", "10th pass"], ["12", "12th pass"], ["iti", "ITI (after 10th or 12th)"],
  ["diploma", "Diploma (polytechnic etc.)"], ["degree", "Graduate"], ["pg", "Postgraduate"],
];

export const STREAMS12 = [
  ["pcm", "Science with Maths (PCM)"], ["pcb", "Science with Biology (PCB)"], ["commerce", "Commerce"],
  ["arts", "Arts / Humanities"], ["other", "Other / vocational"], ["none", "I did not do 12th"],
];

export const TRADES = [
  ["fitter", "Fitter"], ["electrician", "Electrician"], ["welder", "Welder"], ["machinist", "Machinist"],
  ["machinist-grinder", "Machinist (Grinder)"], ["turner", "Turner"], ["wireman", "Wireman"], ["lineman", "Lineman"],
  ["electronics-mechanic", "Electronics Mechanic"], ["instrument-mechanic", "Instrument Mechanic"],
  ["mechanic-diesel", "Mechanic (Diesel)"], ["mechanic-motor", "Mechanic (Motor Vehicle)"],
  ["mechanic-auto-elec", "Mechanic Auto Electrical & Electronics"], ["refrigeration", "Refrigeration & AC Mechanic"],
  ["plumber", "Plumber"], ["pipe-fitter", "Pipe Fitter"], ["carpenter", "Carpenter"], ["mason", "Mason"],
  ["painter", "Painter (General)"], ["sheet-metal", "Sheet Metal Worker"], ["blacksmith", "Blacksmith / Forger & Heat Treater"],
  ["draughtsman-civil", "Draughtsman (Civil)"], ["draughtsman-mech", "Draughtsman (Mechanical)"], ["surveyor", "Surveyor"],
  ["copa", "COPA (Computer Operator)"], ["steno", "Stenographer"], ["lacp", "Lab Assistant (Chemical Plant)"],
  ["aocp", "Attendant Operator (Chemical Plant)"], ["mlt", "Medical Lab Technician"], ["horticulture", "Horticulture"],
  ["photographer", "Digital Photographer"], ["catering", "Catering & Hospitality"], ["library", "Library & Information Science"],
  ["fire-safety", "Fire & Safety"], ["other", "Another trade"],
];

export const DIPLOMAS = [
  ["civil", "Civil"], ["mech", "Mechanical"], ["elec", "Electrical"], ["eee", "Electrical & Electronics"],
  ["ece", "Electronics / Communication"], ["instr", "Instrumentation"], ["chem", "Chemical / Petrochemical"],
  ["agri", "Agriculture Engineering"], ["textile", "Textile"], ["cs", "Computer / IT"], ["auto", "Automobile"],
  ["nursing", "Nursing (GNM)"], ["pharmacy", "Pharmacy"], ["radiography", "X-Ray / Radiography"],
  ["library", "Library Science"], ["mining", "Mining / Mine Survey"], ["mlt", "Medical Lab Technology"], ["physio", "Physiotherapy"],
  ["other", "Another diploma"],
];

export const DEGREES = [
  ["ba", "B.A. (Arts, any other subject)"], ["ba-econ", "B.A./B.Sc. Economics"], ["ba-social", "B.A. Sociology / Psychology"],
  ["bcom", "B.Com."], ["bba", "B.B.A."], ["bsw", "Social Work (BSW)"], ["law", "Law (LLB)"], ["journalism", "Journalism / Mass Comm."],
  ["education", "Education (B.Ed.)"], ["library", "Library Science"],
  ["bsc-pcm", "B.Sc. (Physics, Chemistry, Maths)"], ["bsc-physics", "B.Sc. Physics"], ["bsc-chemistry", "B.Sc. Chemistry"],
  ["bsc-maths", "B.Sc./B.A. Mathematics"], ["bsc-stats", "B.Sc./B.A. Statistics"], ["bsc-bio", "B.Sc. Biology / Life Sciences"],
  ["bsc-biotech", "B.Sc. Biotechnology"], ["bsc-env", "B.Sc. Environmental Science"], ["bsc-geology", "B.Sc. Geology"],
  ["bsc-agri", "B.Sc. Agriculture / Horticulture / Forestry"], ["bsc-home", "Home / Community Science"],
  ["bfsc", "Fisheries Science (B.F.Sc.)"], ["bvsc", "Veterinary (B.V.Sc.)"], ["bca", "BCA / B.Sc. Computer Science / IT"],
  ["nursing", "B.Sc. Nursing"], ["pharmacy", "B.Pharm."], ["physio", "Physiotherapy (B.P.T.)"],
  ["radiography", "B.Sc. Radiography"], ["mbbs", "MBBS / BDS / AYUSH"],
  ["eng-civil", "B.E./B.Tech Civil"], ["eng-mech", "B.E./B.Tech Mechanical"], ["eng-elec", "B.E./B.Tech Electrical"],
  ["eng-eee", "B.E./B.Tech Electrical & Electronics"], ["eng-ece", "B.E./B.Tech Electronics / Communication"],
  ["eng-instr", "B.E./B.Tech Instrumentation"], ["eng-cs", "B.E./B.Tech Computer Science / IT"],
  ["eng-chem", "B.E./B.Tech Chemical"], ["eng-agri", "B.E./B.Tech Agriculture"], ["eng-food", "B.Tech Food / Dairy Technology"],
  ["eng-ship", "B.E./B.Tech Shipbuilding / Naval Architecture"], ["eng-textile", "B.E./B.Tech Textile"],
  ["eng-other", "B.E./B.Tech, another branch"], ["barch", "Architecture (B.Arch.)"], ["other", "Another degree"],
];

export const PGS = [
  ["ma-hindi", "M.A. Hindi"], ["ma-english", "M.A. English"], ["ma-sociology", "M.A. Sociology"], ["econ", "M.A./M.Sc. Economics"],
  ["maths", "M.Sc./M.A. Mathematics"], ["stats", "M.Sc./M.A. Statistics"], ["ma-other", "M.A., another subject"],
  ["mcom", "M.Com."], ["mba-hr", "MBA / PG Diploma in HR"], ["mba-fin", "MBA / PG Diploma in Finance"],
  ["mba-mktg", "MBA / PG Diploma in Marketing"], ["mba-other", "MBA, another area"], ["msw", "Social Work (MSW)"],
  ["ca-cma", "CA or CMA (qualified)"], ["mca", "MCA / M.Sc. Computer Science"], ["mtech", "M.E./M.Tech"],
  ["msc-agri", "M.Sc. Agriculture"], ["msc-geology", "M.Sc. Geology"], ["msc-marine", "M.Sc. Zoology / Marine Biology"],
  ["msc-other", "M.Sc., another subject"], ["llm", "LLM"], ["library", "M.Lib."], ["other", "Another PG degree"],
];

export const STATES = [
  ["AN", "Andaman & Nicobar"], ["AP", "Andhra Pradesh"], ["AR", "Arunachal Pradesh"], ["AS", "Assam"], ["BR", "Bihar"],
  ["CH", "Chandigarh"], ["CG", "Chhattisgarh"], ["DN", "Dadra & Nagar Haveli, Daman & Diu"], ["DL", "Delhi"], ["GA", "Goa"],
  ["GJ", "Gujarat"], ["HR", "Haryana"], ["HP", "Himachal Pradesh"], ["JK", "Jammu & Kashmir"], ["JH", "Jharkhand"],
  ["KA", "Karnataka"], ["KL", "Kerala"], ["LA", "Ladakh"], ["LD", "Lakshadweep"], ["MP", "Madhya Pradesh"],
  ["MH", "Maharashtra"], ["MN", "Manipur"], ["ML", "Meghalaya"], ["MZ", "Mizoram"], ["NL", "Nagaland"], ["OD", "Odisha"],
  ["PY", "Puducherry"], ["PB", "Punjab"], ["RJ", "Rajasthan"], ["SK", "Sikkim"], ["TN", "Tamil Nadu"], ["TG", "Telangana"],
  ["TR", "Tripura"], ["UP", "Uttar Pradesh"], ["UK", "Uttarakhand"], ["WB", "West Bengal"],
];
export const labelOf = (list, id) => { const x = list.find(([k]) => k === id); return x ? tr(x[1]) : id; };
