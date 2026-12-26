/**
 * Guided diagnosis as a tiny deterministic filter over authored cause IDs.
 * Questions are answered in order; each answer keeps only the causes that
 * the content author listed as compatible with that answer.
 */
export function getDiagnosisState(issue, answers = {}) {
  let remainingCauses = [...issue.causes];
  const answered = [];
  let nextQuestion = null;

  for (const question of issue.questions || []) {
    const selectedValue = answers[question.id];
    const selectedOption = selectedValue
      ? question.options.find((option) => option.value === selectedValue)
      : null;

    if (!selectedOption) {
      if (!nextQuestion) nextQuestion = question;
      break;
    }

    answered.push({ question, option: selectedOption });
    const allowed = new Set(selectedOption.causeIds || []);
    remainingCauses = remainingCauses.filter((cause) => allowed.has(cause.id));
  }

  remainingCauses = remainingCauses.sort(
    (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
  );

  return {
    answered,
    nextQuestion,
    remainingCauses,
    complete: nextQuestion === null,
    totalQuestions: (issue.questions || []).length,
  };
}

export function answerQuestion(answers, questionId, optionValue) {
  return { ...answers, [questionId]: optionValue };
}

/**
 * Change an earlier answer: drop it and every answer after it, then return to
 * that question so the user can pick again in sequence.
 */
export function rewindToQuestion(issue, answers, questionId) {
  const index = (issue.questions || []).findIndex((question) => question.id === questionId);
  if (index < 0) return { ...answers };
  const next = { ...answers };
  for (const question of issue.questions.slice(index)) {
    delete next[question.id];
  }
  return next;
}
