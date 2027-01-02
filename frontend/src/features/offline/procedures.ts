/** Fallback steps for an outage. They only describe what CrewRail itself does and supports. */
export interface Step { id: string; text: string }
export interface Phase { id: string; title: string; steps: Step[] }

export const PHASES: Phase[] = [
  { id: 'before', title: 'Be ready before an outage', steps: [
    { id: 'export', text: 'At the start of each shift, export or print the open vacancies, duty status and crew list on the Data exports tab.' },
    { id: 'boards', text: 'Print the boards you are calling from, in their current order.' },
    { id: 'store', text: 'Keep exported files only where company policy allows employee data to be kept.' },
    { id: 'contacts', text: 'Keep your site’s phone list and the crew office supervisor’s number on paper.' },
  ] },
  { id: 'during', title: 'While CrewRail or the network is down', steps: [
    { id: 'confirm', text: 'Confirm the outage: the offline banner is shown, or pages report that the backend cannot be reached.' },
    { id: 'tell', text: 'Tell the supervisor and agree who calls crew by phone.' },
    { id: 'log', text: 'Start the outage log. It works offline and is saved on this device as you type.' },
    { id: 'eligible', text: 'Work from the last print or export. Check rest and qualifications with the supervisor before each call, because CrewRail cannot check them for you.' },
    { id: 'record', text: 'Enter every phone call and every on-duty and off-duty time in the outage log.' },
  ] },
  { id: 'after', title: 'After service is back', steps: [
    { id: 'verify', text: 'Check that the connection indicator is green, then refresh vacancies and duty status.' },
    { id: 'times', text: 'Send the logged duty times first, so rest and eligibility are up to date before the next call.' },
    { id: 'calls', text: 'Enter the outcome of each phone call on its vacancy, and mark it as entered in the log.' },
    { id: 'archive', text: 'Download the outage log, give it to the supervisor, and close it.' },
  ] },
];
