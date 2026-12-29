import test from "node:test";
import assert from "node:assert/strict";
import { datesIn, kindOf, once, parsePage, parseSsc, parseTable } from "../src/notices.js";

const site = { id: "x", url: "https://example.gov.in/news/" }, TODAY = "2026-12-29";
const one = (html) => parsePage(html, site, TODAY);

test("titles go to the right section", () => {
  for (const [t, k] of [
    ["Admit Card for Junior Court Assistant 2026", "admit"], ["DOWNLOAD HALL TICKET FOR ASSISTANT DIRECTOR", "admit"], ["Tentative Answer Key of Paper I", "key"],
    ["Final Results of Assistant Director Examination", "result"], ["Second Merit List of M.Sc. 2026", "result"], ["Roll No. wise marks dated 30.11.2026 of interviewed candidates - Lecturer (Advt. No. 86/2024)", "result"],
    ["Recruitment of Constables 2026", "job"], ["Interview Schedule - Inspector", "exam"], ["Filling up of Examination Form Semester III", "exam"], ["Ph.D. Admission 2026-27", "admission"], ["Syllabus for Sub-Inspector", "syllabus"], ["कनिष्ठ सहायक भर्ती 2026", "job"], ["Office closed on Monday", null],
    ["विज्ञापन नई सूचना", "job"],
  ]) assert.equal(kindOf(t), k, t);
});
test("Indian dates are read day first, and impossible dates are ignored", () => {
  assert.deepEqual(datesIn("Last date 05.01.2027"), ["2027-01-05"]);
  assert.deepEqual(datesIn("12th December 2026"), ["2026-12-12"]);
  assert.deepEqual(datesIn("31.02.2026"), []);
});
test("a table row gives the title, full link and date", () => {
  assert.deepEqual(one('<table><tr><td>24-12-2026</td><td><a href="../a/b.pdf">Final Result of Stenographer Examination 2026</a></td></tr></table>'),
    [{ t: "Final Result of Stenographer Examination 2026", u: "https://example.gov.in/a/b.pdf", k: "result", d: "2026-12-24", s: "x" }]);
});
test("a 'click here' link takes its title from the row", () => {
  const [n] = one('<ul><li>Recruitment of Assistant Engineer Advt 5/2026 <a href="/x.pdf">Click here</a> 20/12/2026</li></ul>');
  assert.match(n.t, /^Recruitment of Assistant Engineer Advt 5\/2026/); assert.equal(n.d, "2026-12-20");
});
test("leftovers from the page are cut from titles", () => {
  const [n] = one('<ul><li>28/12/2026 <a href="/r.pdf">Declaration of Result for Advt. No. 18 of 2026 - PDF size: .</a></li></ul>');
  assert.equal(n.t, "Declaration of Result for Advt. No. 18 of 2026");
});
test("old notices, tenders and script links are left out", () => {
  assert.deepEqual(one('<ul><li><a href="/o.pdf">Final Result of Clerk Examination 2025</a> 01.01.2025</li><li><a href="/t.pdf">Tender for supply of answer sheets 2026</a></li><li><a href="javascript:alert(1)">Result of Clerk Examination 2026</a></li></ul>'), []);
});
test("a month in the file address counts only as a month", () => {
  const [n] = one('<p><a href="https://example.gov.in/uploads/2026/12/r.pdf">Final Result of Clerk Examination</a></p>');
  assert.equal(n.d, "2026-12-01"); assert.equal(n.m, 1);
});
test("a title printed twice is shown once", () => {
  const t = "Notice regarding NCC Enrollment 2026 for First-Year Students";
  assert.equal(once(`${t} ${t}`), t); assert.equal(once(t), t);
});
test("the SSC notice board", () => {
  const [n] = parseSsc({ data: [{ headline: "Junior Engineer Examination, 2026: Tentative Answer Keys", createdAt: "2026-12-09T10:00:00", attachments: [{ path: "a\\b c.pdf" }] }] }, { id: "ssc" }, TODAY);
  assert.equal(n.k, "key"); assert.equal(n.u, "https://ssc.gov.in/api/attachment/a/b%20c.pdf");
});
test("the recruitment table of a district website", () => {
  const row = (t, d, a, b, u = "https://cdn.s3waas.gov.in/x/1.pdf") => `<tr> <td>${t}</td> <td><p>${d}</p> </td> <td>${a}</td> <td>${b}</td> <td><a href="${u}">View (2 MB)</a></td> </tr>`;
  const got = parseTable(`<table><thead><tr><th>Title</th></tr></thead><tbody>${[
    row("District Legal Services Authority.", "Posts of Peon on contract", "16/12/2026", "05/01/2027"),
    row("Old notice for Clerk recruitment", "", "01/01/2026", "05/01/2027"), row("Ended recruitment of Clerk", "", "01/12/2026", "28/12/2026"), row("Merit list for PDS dealership licences", "", "20/12/2026", "08/01/2027"),
    row("Merit list of Data Entry Operator recruitment", "", "20/12/2026", "08/01/2027", "javascript:x"),
    row("LIST OF REJECTED APPLICATIONS for the post of Peon", "", "19/12/2026", "08/01/2027"),
  ].join("")}</tbody></table>`, site, TODAY);
  assert.deepEqual(got, [
    { t: "Merit list of Data Entry Operator recruitment", u: site.url, k: "result", d: "2026-12-20", e: "2027-01-08", s: "x" },
    { t: "District Legal Services Authority: Posts of Peon on contract", u: "https://cdn.s3waas.gov.in/x/1.pdf", k: "job", d: "2026-12-16", e: "2027-01-05", s: "x" },
  ].toSpliced(1, 0, { t: "LIST OF REJECTED APPLICATIONS for the post of Peon", u: "https://cdn.s3waas.gov.in/x/1.pdf", k: "result", d: "2026-12-19", e: "2027-01-08", s: "x" }));
});
