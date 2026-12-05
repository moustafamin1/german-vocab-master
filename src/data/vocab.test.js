import { describe, expect, test } from 'vitest';
import vocabData from './vocab.json';

describe('vocab.json integrity', () => {
    test('contains expected counts across Noun, Phrase, Verb, and Grammar', () => {
        const counts = vocabData.reduce((acc, item) => {
            acc[item.type] = (acc[item.type] || 0) + 1;
            return acc;
        }, {});

        expect(vocabData.length).toBe(2455);
        expect(counts.Noun).toBe(541);
        expect(counts.Phrase).toBe(1035);
        expect(counts.Verb).toBe(648);
        expect(counts.Grammar).toBe(231);
    });

    test('all Verb entries have required conjugation, baseVerb, Present sentence, and valid levels', () => {
        const verbs = vocabData.filter(item => item.type === 'Verb');
        const validLevels = new Set(['A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2']);
        const seenWords = new Set();

        for (const verb of verbs) {
            expect(verb.word).toBeTruthy();
            expect(seenWords.has(verb.word.toLowerCase())).toBe(false);
            seenWords.add(verb.word.toLowerCase());

            expect(verb.baseVerb).toBeTruthy();
            expect(verb.english).toBeTruthy();
            expect(verb.pastSimple).toBeTruthy();
            expect(verb.pastPerfect.startsWith('hat ') || verb.pastPerfect.startsWith('ist ')).toBe(true);
            expect(verb.sentence.trim().split(/\s+/).length).toBeGreaterThanOrEqual(3);
            expect(verb.exampleTranslation).toBeTruthy();
            expect(validLevels.has(verb.level)).toBe(true);
            expect(verb.article).toBe('');
        }
    });
});
