import { describe, expect, test } from 'vitest';
import {
    simplifyAnswer,
    isWordCompatibleWithMode,
    selectQuizMode,
    selectQuizVariant,
    swapPerfektAuxiliary,
    generateMultipleChoiceOptions,
    checkAnswer,
    enrichVocabWithBundledVerbs,
} from './verb-quiz-logic';

const sampleVerbs = [
    {
        word: 'abnehmen',
        type: 'Verb',
        baseVerb: 'nehmen',
        english: 'to lose weight / decrease',
        pastSimple: 'nahm ab',
        pastPerfect: 'hat abgenommen',
        sentence: 'Ich nehme langsam ein paar Kilo ab.',
        exampleTranslation: 'I am slowly losing a few kilos.',
        level: 'A2.2',
    },
    {
        word: 'aufnehmen',
        type: 'Verb',
        baseVerb: 'nehmen',
        english: 'to record / admit / take up',
        pastSimple: 'nahm auf',
        pastPerfect: 'hat aufgenommen',
        sentence: 'Die Firma nimmt neue Mitarbeiter auf.',
        exampleTranslation: 'The company is taking on new employees.',
        level: 'B1.1',
    },
    {
        word: 'annehmen',
        type: 'Verb',
        baseVerb: 'nehmen',
        english: 'to accept / assume',
        pastSimple: 'nahm an',
        pastPerfect: 'hat angenommen',
        sentence: 'Wir nehmen dein Angebot gern an.',
        exampleTranslation: 'We gladly accept your offer.',
        level: 'B1.1',
    },
    {
        word: 'zunehmen',
        type: 'Verb',
        baseVerb: 'nehmen',
        english: 'to increase / gain weight',
        pastSimple: 'nahm zu',
        pastPerfect: 'hat zugenommen',
        sentence: 'Der Verkehr nimmt jeden Morgen zu.',
        exampleTranslation: 'Traffic increases every morning.',
        level: 'B1.1',
    },
    {
        word: 'ankommen',
        type: 'Verb',
        baseVerb: 'kommen',
        english: 'to arrive',
        pastSimple: 'kam an',
        pastPerfect: 'ist angekommen',
        sentence: 'Der Zug kommt pünktlich an.',
        exampleTranslation: 'The train arrives on time.',
        level: 'A1.2',
    },
    {
        word: 'sich verlassen',
        type: 'Verb',
        baseVerb: 'lassen',
        english: 'to rely on',
        pastSimple: 'verließ sich',
        pastPerfect: 'hat sich verlassen',
        sentence: 'Du kannst dich auf mich verlassen.',
        exampleTranslation: 'You can rely on me.',
        level: 'B1.1',
    },
    {
        word: 'verlassen',
        type: 'Verb',
        baseVerb: 'lassen',
        english: 'to leave',
        pastSimple: 'verließ',
        pastPerfect: 'hat verlassen',
        sentence: 'Der Zug verlässt den Bahnhof.',
        exampleTranslation: 'The train leaves the station.',
        level: 'A2.2',
    },
];

const sampleNoun = {
    word: 'Auto',
    type: 'Noun',
    article: 'das',
    english: 'The car',
    sentence: 'Hast du ein Auto?',
    level: 'A1.1',
};

const samplePhrase = {
    word: 'Alles klar',
    type: 'Phrase',
    article: '',
    english: 'Alright',
    sentence: 'Alles klar.',
    level: 'A1.2',
};

const sampleGrammar = {
    word: 'Diese',
    type: 'Grammar',
    phrase: '______ Kinder spielen draußen.',
    english: 'These children are playing outside.',
    wrongChoices: ['Dieser', 'Diesen', 'Diesem'],
    level: 'Grammar',
};

describe('verb-quiz-logic', () => {
    test('simplifyAnswer normalizes umlauts, eszett, punctuation, and spaces', () => {
        expect(simplifyAnswer('hat sich geärgert!')).toBe('hatsichgeargert');
        expect(simplifyAnswer('schließen')).toBe('schliessen');
        expect(simplifyAnswer('  Ich nehme ab. ')).toBe('ichnehmeab');
    });

    test('isWordCompatibleWithMode handles Verb, Noun, Phrase, and Grammar', () => {
        const verb = sampleVerbs[0];
        expect(isWordCompatibleWithMode(verb, 'multipleChoice')).toBe(true);
        expect(isWordCompatibleWithMode(verb, 'written')).toBe(true);
        expect(isWordCompatibleWithMode(verb, 'wordOrder')).toBe(true);
        expect(isWordCompatibleWithMode(verb, 'article')).toBe(false);

        expect(isWordCompatibleWithMode({ ...verb, sentence: 'abnehmen' }, 'wordOrder')).toBe(false);
        expect(isWordCompatibleWithMode(sampleNoun, 'article')).toBe(true);
        expect(isWordCompatibleWithMode(samplePhrase, 'wordOrder')).toBe(true);
        expect(isWordCompatibleWithMode(sampleGrammar, 'written')).toBe(false);
    });

    test('selectQuizMode preserves Phrase/Grammar rules and rotates Verb across enabled modes', () => {
        expect(selectQuizMode(samplePhrase, ['multipleChoice', 'wordOrder'])).toBe('wordOrder');
        expect(selectQuizMode(sampleGrammar, ['multipleChoice', 'written', 'wordOrder'])).toBe('multipleChoice');

        const verb = sampleVerbs[0];
        const modes = ['multipleChoice', 'written', 'wordOrder'];
        expect(selectQuizMode(verb, modes, () => 0.0)).toBe('multipleChoice');
        expect(selectQuizMode(verb, modes, () => 0.5)).toBe('written');
        expect(selectQuizMode(verb, modes, () => 0.99)).toBe('wordOrder');
    });

    test('selectQuizVariant enables verbPerfekt only for Verb in multipleChoice/written', () => {
        const verb = sampleVerbs[0];
        expect(selectQuizVariant(verb, 'multipleChoice', () => 0.2)).toBe('verbPerfekt');
        expect(selectQuizVariant(verb, 'multipleChoice', () => 0.8)).toBe('default');
        expect(selectQuizVariant(verb, 'written', () => 0.2)).toBe('verbPerfekt');
        expect(selectQuizVariant(verb, 'wordOrder', () => 0.2)).toBe('default');
        expect(selectQuizVariant(sampleNoun, 'multipleChoice', () => 0.2)).toBe('default');
    });

    test('swapPerfektAuxiliary swaps hat and ist cleanly', () => {
        expect(swapPerfektAuxiliary('hat abgenommen')).toBe('ist abgenommen');
        expect(swapPerfektAuxiliary('ist angekommen')).toBe('hat angekommen');
        expect(swapPerfektAuxiliary('unknown')).toBeNull();
    });

    test('generateMultipleChoiceOptions prioritizes same-base-verb siblings for Verb default', () => {
        const options = generateMultipleChoiceOptions(sampleVerbs[0], sampleVerbs, 'default', () => 0.5);
        expect(options).toHaveLength(4);
        const words = options.map(o => o.word);
        expect(new Set(words).size).toBe(4);
        expect(words).toContain('abnehmen');
        // All 4 should come from the 'nehmen' family
        expect(options.every(o => o.baseVerb === 'nehmen')).toBe(true);
    });

    test('generateMultipleChoiceOptions builds Perfekt options with aux swap and sibling Perfekts', () => {
        const options = generateMultipleChoiceOptions(sampleVerbs[0], sampleVerbs, 'verbPerfekt', () => 0.5);
        expect(options).toHaveLength(4);
        expect(new Set(options).size).toBe(4);
        expect(options).toContain('hat abgenommen');
        expect(options).toContain('ist abgenommen');
    });

    test('generateMultipleChoiceOptions falls back cleanly when pool is small', () => {
        const smallPool = [sampleVerbs[4], sampleNoun];
        const options = generateMultipleChoiceOptions(sampleVerbs[4], smallPool, 'default', () => 0.5);
        expect(options).toHaveLength(2);
        expect(options.map(o => o.word)).toContain('ankommen');
    });

    test('checkAnswer validates Verb across infinitive, Perfekt, wordOrder, and reflexive distinction', () => {
        const verb = sampleVerbs[0];
        expect(checkAnswer(verb, 'multipleChoice', 'default', 'abnehmen')).toBe(true);
        expect(checkAnswer(verb, 'written', 'default', 'abnehmen')).toBe(true);
        expect(checkAnswer(verb, 'written', 'default', 'aufnehmen')).toBe(false);

        expect(checkAnswer(verb, 'multipleChoice', 'verbPerfekt', 'hat abgenommen')).toBe(true);
        expect(checkAnswer(verb, 'written', 'verbPerfekt', 'hat abgenommen')).toBe(true);
        expect(checkAnswer(verb, 'written', 'verbPerfekt', 'ist abgenommen')).toBe(false);

        expect(checkAnswer(verb, 'wordOrder', 'default', 'Ich nehme langsam ein paar Kilo ab.')).toBe(true);
        expect(checkAnswer(verb, 'wordOrder', 'default', 'Ich nehme ab.')).toBe(false);

        // Reflexive vs non-reflexive must stay distinct
        expect(checkAnswer(sampleVerbs[5], 'written', 'default', 'verlassen')).toBe(false);
        expect(checkAnswer(sampleVerbs[5], 'written', 'default', 'sich verlassen')).toBe(true);

        // Noun & Article still work
        expect(checkAnswer(sampleNoun, 'article', 'default', 'das')).toBe(true);
        expect(checkAnswer(sampleNoun, 'written', 'default', 'das Auto')).toBe(true);
        expect(checkAnswer(sampleNoun, 'written', 'default', 'Auto')).toBe(true);
    });

    test('enrichVocabWithBundledVerbs backfills stale cached Verb fields without overwriting fresh synced fields', () => {
        const staleCache = [
            {
                word: 'abnehmen',
                type: 'Verb',
                english: 'to lose weight / decrease',
                sentence: 'Ich nehme langsam ein paar Kilo ab.',
                level: 'A2.2',
                // missing baseVerb, pastSimple, pastPerfect, exampleTranslation
            },
            {
                word: 'ankommen',
                type: 'Verb',
                baseVerb: 'kommen',
                english: 'to arrive',
                pastSimple: 'kam an',
                pastPerfect: 'ist angekommen',
                sentence: 'Der Zug kommt pünktlich an.',
                exampleTranslation: 'Custom sheet translation.',
                level: 'A1.2',
            },
            sampleNoun,
        ];

        const enriched = enrichVocabWithBundledVerbs(staleCache, sampleVerbs);
        expect(enriched[0]).toMatchObject({
            baseVerb: 'nehmen',
            pastSimple: 'nahm ab',
            pastPerfect: 'hat abgenommen',
            exampleTranslation: 'I am slowly losing a few kilos.',
        });
        expect(enriched[1].exampleTranslation).toBe('Custom sheet translation.');
        expect(enriched[2]).toBe(sampleNoun);
    });
});
