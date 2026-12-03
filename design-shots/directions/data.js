// Made-up data shared by the three direction mockups. Not real people.
window.DEMO = {
  therapist: 'Dr Demo Therapist',
  patients: [
    { name: 'Huda Test', file: 'DEMO-3307', side: 'Both', last: '24 Nov 2026', ago: '9 days ago', limited: 4, sessions: 1 },
    { name: 'Karim Demo', file: 'DEMO-4480', side: 'Not set', last: null, ago: null, limited: 0, sessions: 0 },
    { name: 'Rana Example', file: 'DEMO-1042', side: 'Right', last: '1 Dec 2026', ago: '2 days ago', limited: 3, sessions: 5 },
    { name: 'Yousef Sample', file: 'DEMO-2210', side: 'Left', last: '26 Nov 2026', ago: '7 days ago', limited: 2, sessions: 5 },
  ],
  patient: {
    name: 'Rana Example',
    file: 'DEMO-1042',
    side: 'Right',
    notes: 'Made-up patient. Right distal radius fracture, cast off 3 weeks ago. Stiff elbow and wrist.',
    since: '23 Oct 2026',
  },
  // Latest reading per movement (AROM), with the previous one for the change.
  latest: [
    {
      movement: 'Elbow flexion–extension', normal: [0, 150],
      left: { start: 0, end: 146, prev: null, limited: false },
      right: { start: 8, end: 131, prev: 123, limited: true },
    },
    {
      movement: 'Wrist ulnar deviation', normal: [0, 30],
      left: { start: 0, end: 31, prev: null, limited: false },
      right: { start: 0, end: 18, prev: null, limited: true },
    },
    {
      movement: 'Wrist radial deviation', normal: [0, 20],
      left: { start: 0, end: 21, prev: null, limited: false },
      right: { start: 0, end: 12, prev: null, limited: false },
    },
  ],
  // Right elbow over time (end reading), left once.
  trend: {
    movement: 'Elbow flexion–extension', normal: [0, 150],
    dates: ['23 Oct', '6 Nov', '20 Nov', '1 Dec'],
    right: [96, 111, 123, 131],
    left: [146, null, null, null],
  },
  sessions: [
    { date: '1 Dec 2026', type: 'AROM', joint: 'Wrist', count: 4, limited: 1 },
    { date: '1 Dec 2026', type: 'AROM', joint: 'Elbow', count: 2, limited: 1 },
    { date: '20 Nov 2026', type: 'AROM', joint: 'Elbow', count: 2, limited: 1 },
    { date: '6 Nov 2026', type: 'AROM', joint: 'Elbow', count: 2, limited: 1 },
    { date: '23 Oct 2026', type: 'AROM', joint: 'Elbow', count: 2, limited: 1 },
  ],
  // The session just measured.
  result: {
    joint: 'Elbow', type: 'AROM', date: '1 Dec 2026, 10:12',
    rows: [
      { movement: 'Elbow flexion–extension', normal: [0, 150],
        left: { start: 0, end: 146, limited: false }, right: { start: 8, end: 131, limited: true } },
    ],
  },
}

/** Shows the screen named in the address (#list, #profile, #results). */
window.showScreen = function () {
  const name = (location.hash || '#list').slice(1)
  document.querySelectorAll('[data-screen]').forEach((el) => {
    el.hidden = el.dataset.screen !== name
  })
}
window.addEventListener('hashchange', window.showScreen)
