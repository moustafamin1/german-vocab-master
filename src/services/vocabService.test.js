import { describe, expect, test } from 'vitest';
import { cleanVocabData } from './vocabService';

describe('vocabService cleanVocabData', () => {
    test('parses Verb rows with Base Verb, Past Simple, Past Perfect, and Example Translation without stripping articles', () => {
        const rows = [
            {
                Word: 'abnehmen',
                Type: 'verb',
                'English Translation': 'to lose weight / decrease',
                'A1 Sentence': 'Ich nehme langsam ein paar Kilo ab.',
                Level: 'A2.2',
                'Trivia / Memory Tip': 'Separable (ab|nehmen).',
                'Base Verb': 'nehmen',
                'Past Simple': 'nahm ab',
                'Past Perfect': 'hat abgenommen',
                'Example Translation': 'I am slowly losing a few kilos.',
            },
        ];

        const cleaned = cleanVocabData(rows);
        expect(cleaned).toHaveLength(1);
        expect(cleaned[0]).toMatchObject({
            word: 'abnehmen',
            type: 'Verb',
            english: 'to lose weight / decrease',
            article: '',
            sentence: 'Ich nehme langsam ein paar Kilo ab.',
            level: 'A2.2',
            trivia: 'Separable (ab|nehmen).',
            baseVerb: 'nehmen',
            pastSimple: 'nahm ab',
            pastPerfect: 'hat abgenommen',
            exampleTranslation: 'I am slowly losing a few kilos.',
        });
    });

    test('extracts articles for Nouns and leaves Verb/Phrase untouched', () => {
        const rows = [
            {
                Word: 'Das Auto',
                Type: 'Noun',
                'English Translation': 'The car',
                'A1 Sentence': 'Hast du ein Auto?',
                Level: 'A1.1',
                Plural: 'die Autos',
            },
            {
                Word: 'Das passt mir.',
                Type: 'Phrase',
                'English Translation': 'That fits me.',
                'A1 Sentence': 'Passt es dir?',
                Level: 'A1.2',
            },
        ];

        const cleaned = cleanVocabData(rows);
        expect(cleaned[0].article).toBe('das');
        expect(cleaned[0].word).toBe('Auto');
        expect(cleaned[0].plural).toBe('die Autos');

        expect(cleaned[1].article).toBe('');
        expect(cleaned[1].word).toBe('Das passt mir.');
    });

    test('parses Grammar rows with hardcodedType', () => {
        const rows = [
            {
                Phrase: '______ Kinder spielen.',
                Word: 'Diese',
                'English Translation': 'These children are playing.',
                'Wrong choices': 'Dieser / Diesen / Diesem',
                'Memory tip': 'Plural Nom',
            },
        ];

        const cleaned = cleanVocabData(rows, 'Grammar');
        expect(cleaned[0]).toMatchObject({
            word: 'Diese',
            type: 'Grammar',
            level: 'Grammar',
            phrase: '______ Kinder spielen.',
            wrongChoices: ['Dieser', 'Diesen', 'Diesem'],
        });
    });
});
