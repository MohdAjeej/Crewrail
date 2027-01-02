/** FullCalendar settings that give its previous/next and "+more" controls an accessible name and role. */
export const calendarA11y = {
  buttonIcons: false as const,
  buttonText: { prev: '‹', next: '›', today: 'Today' },
  moreLinkDidMount: ({ el }: { el: HTMLElement }) => { el.setAttribute('role', 'button'); },
};
