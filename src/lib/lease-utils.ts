export function calculateMilestones(start: Date, end: Date) {
  const totalDurationMs = end.getTime() - start.getTime();

  return {
    milestone1: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.5),
      sent: false,
    },
    milestone2: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.75),
      sent: false,
    },
    milestone3: {
      triggerDate: new Date(start.getTime() + totalDurationMs * 0.9),
      sent: false,
    },
    expired: { sent: false },
  };
}

