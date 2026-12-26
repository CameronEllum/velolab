import { describe, expect, it } from 'vitest';
import {
  answerQuestion,
  getDiagnosisState,
  rewindToQuestion,
} from '../../src/search/diagnosis.js';
import { loadRepository } from './helpers.js';

const repo = loadRepository();
const brake = repo.getIssue('brake-squeal');
const gears = repo.getIssue('gear-skipping');
const chain = repo.getIssue('chain-wear');

const causeIds = (issue, answers) =>
  getDiagnosisState(issue, answers).remainingCauses.map((cause) => cause.id);

describe('guided diagnosis filtering', () => {
  it('starts at the first question with every cause possible', () => {
    const state = getDiagnosisState(brake, {});
    expect(state.nextQuestion.id).toBe('sound');
    expect(state.complete).toBe(false);
    expect(state.remainingCauses).toHaveLength(brake.causes.length);
    expect(state.answered).toEqual([]);
  });

  it('narrows causes after each answer and finishes on the last one', () => {
    const answers1 = answerQuestion({}, 'sound', 'squeal');
    const state1 = getDiagnosisState(brake, answers1);
    expect(state1.nextQuestion.id).toBe('pattern');
    expect(state1.answered).toHaveLength(1);
    expect(causeIds(brake, answers1)).toEqual(['pad-glazing', 'contamination', 'rotor-alignment']);

    const answers2 = { ...answers1, pattern: 'rhythmic' };
    const state2 = getDiagnosisState(brake, answers2);
    expect(state2.complete).toBe(true);
    expect(state2.nextQuestion).toBeNull();
    expect(causeIds(brake, answers2)).toEqual(['rotor-alignment']);
  });

  it('returns grinding causes only in a sensible priority order', () => {
    expect(causeIds(brake, { sound: 'grind', pattern: 'none' })).toEqual(['worn-pads']);
    expect(causeIds(brake, { sound: 'grind', pattern: 'rhythmic' })).toEqual(['worn-rotor']);
    expect(causeIds(brake, { sound: 'low-speed', pattern: 'none' })).toEqual([
      'pad-glazing',
      'contamination',
    ]);
  });

  it('keeps every cause possible when the user is unsure', () => {
    const answers = { sound: 'unsure', pattern: 'unsure' };
    expect(causeIds(brake, answers)).toHaveLength(brake.causes.length);
  });

  it('can produce an honest empty result for contradictory answers', () => {
    // coasting noise points away from the crank; "crank area" then removes all
    // authored causes rather than inventing a new one.
    const answers = { coasting: 'coasting-too', location: 'crank' };
    expect(causeIds(repo.getIssue('pedal-click'), answers)).toEqual([]);
    expect(getDiagnosisState(repo.getIssue('pedal-click'), answers).complete).toBe(true);
  });

  it('removes later answers when an earlier answer is changed', () => {
    const answers = { sound: 'squeal', pattern: 'rhythmic' };
    const rewound = rewindToQuestion(brake, answers, 'sound');
    expect(rewound).toEqual({});
    const onlySecond = rewindToQuestion(brake, answers, 'pattern');
    expect(onlySecond).toEqual({ sound: 'squeal' });
  });

  it('works for other question graphs (gears, chain)', () => {
    const gearState = getDiagnosisState(gears, { when: 'front', stand: 'load' });
    expect(causeIds(gears, { when: 'front', stand: 'load' })).toEqual(['front-derailleur']);
    expect(gearState.complete).toBe(true);

    const hanger = causeIds(gears, { when: 'all-gears', stand: 'stand' });
    expect(hanger).toContain('hanger-alignment');
    expect(hanger).toContain('di2-battery');
    expect(hanger).not.toContain('cassette-wear');

    const chainState = getDiagnosisState(chain, {});
    expect(chainState.nextQuestion.id).toBe('sign');
    expect(causeIds(chain, { sign: 'wear' })).toEqual(['chain-replace']);
    expect(chainState.complete).toBe(false);
  });

  it('every option label references valid causes and sorts remaining causes by sortOrder', () => {
    for (const issue of repo.issues) {
      for (const question of issue.questions) {
        for (const option of question.options) {
          const causeSet = new Set(issue.causes.map((cause) => cause.id));
          expect(option.causeIds.length).toBeGreaterThan(0);
          for (const id of option.causeIds) expect(causeSet.has(id)).toBe(true);
        }
      }
      const state = getDiagnosisState(issue, {});
      const orders = state.remainingCauses.map((cause) => cause.sortOrder);
      expect(orders).toEqual([...orders].sort((a, b) => a - b));
    }
  });
});
