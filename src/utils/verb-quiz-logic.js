/**
 * Pure quiz selection, distractor generation, and answer-checking helpers,
 * including full support for the Verb entity type (base-verb families,
 * Perfekt quizzing, and Present-tense wordOrder).
 */

/**
 * Normalize a German answer string for tolerant comparison
 * (case-insensitive, umlaut/ß normalized, punctuation & whitespace stripped).
 */
export function simplifyAnswer(str) {
    if (!str) return '';
    return str.toLowerCase()
        .replace(/ä/g, 'a')
        .replace(/ö/g, 'o')
        .replace(/ü/g, 'u')
        .replace(/ae/g, 'a')
        .replace(/oe/g, 'o')
        .replace(/ue/g, 'u')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/ß/g, 'ss')
        .replace(/[\s\p{P}\p{S}]/gu, '');
}

/**
 * Fisher-Yates shuffle using a provided RNG function.
 */
function shuffleArray(items, rng = Math.random) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/**
 * Returns true if the given vocabulary item can be quizzed in `mode`.
 */
export function isWordCompatibleWithMode(word, mode) {
    if (!word) return false;
    if (mode === 'article') {
        return word.type === 'Noun' && Boolean(word.article);
    }
    if (mode === 'wordOrder') {
        if (word.type === 'Phrase') return true;
        if (word.type === 'Verb') {
            return Boolean(word.sentence && word.sentence.trim().split(/\s+/).length >= 2);
        }
        return false;
    }
    if (mode === 'multipleChoice') {
        return true;
    }
    if (mode === 'written') {
        return word.type !== 'Grammar';
    }
    return true;
}

/**
 * Selects a quiz mode for `word` from `selectedModes`.
 * Preserves legacy behavior for Phrase (prefers wordOrder) and Grammar (forces multipleChoice),
 * while allowing Verb to rotate across all enabled compatible modes.
 */
export function selectQuizMode(word, selectedModes, rng = Math.random) {
    const validModesForWord = selectedModes.filter(mode => isWordCompatibleWithMode(word, mode));
    if (validModesForWord.length === 0) return 'multipleChoice';

    if (word.type === 'Phrase' && selectedModes.includes('wordOrder')) {
        return 'wordOrder';
    }
    if (word.type === 'Grammar') {
        return 'multipleChoice';
    }

    return validModesForWord[Math.floor(rng() * validModesForWord.length)];
}

/**
 * Selects whether a Verb in multipleChoice/written mode tests the Perfekt form
 * ('verbPerfekt') or the infinitive meaning ('default').
 */
export function selectQuizVariant(word, quizMode, rng = Math.random) {
    if (
        word?.type === 'Verb' &&
        (quizMode === 'multipleChoice' || quizMode === 'written') &&
        Boolean(word.pastPerfect)
    ) {
        return rng() < 0.5 ? 'verbPerfekt' : 'default';
    }
    return 'default';
}

/**
 * Swaps 'hat ' <-> 'ist ' in a Perfekt string to build a high-value auxiliary distractor.
 */
export function swapPerfektAuxiliary(pastPerfect) {
    if (!pastPerfect) return null;
    if (pastPerfect.startsWith('hat ')) {
        return 'ist ' + pastPerfect.slice(4);
    }
    if (pastPerfect.startsWith('ist ')) {
        return 'hat ' + pastPerfect.slice(4);
    }
    return null;
}

/**
 * Generates up to 4 shuffled Multiple Choice options for `targetWord`.
 */
export function generateMultipleChoiceOptions(targetWord, vocabPool, quizVariant = 'default', rng = Math.random) {
    if (targetWord.type === 'Grammar' && targetWord.wrongChoices && targetWord.wrongChoices.length > 0) {
        return shuffleArray([targetWord, ...targetWord.wrongChoices], rng);
    }

    if (targetWord.type === 'Verb' && quizVariant === 'verbPerfekt' && targetWord.pastPerfect) {
        const correct = targetWord.pastPerfect.trim();
        const seen = new Set([correct.toLowerCase()]);
        const distractors = [];

        const swapped = swapPerfektAuxiliary(correct);
        if (swapped && !seen.has(swapped.toLowerCase())) {
            seen.add(swapped.toLowerCase());
            distractors.push(swapped);
        }

        const siblingVerbs = shuffleArray(
            vocabPool.filter(v =>
                v.type === 'Verb' &&
                v.word !== targetWord.word &&
                v.baseVerb &&
                v.baseVerb === targetWord.baseVerb &&
                v.pastPerfect
            ),
            rng
        );

        for (const sib of siblingVerbs) {
            if (distractors.length >= 3) break;
            const perf = sib.pastPerfect.trim();
            if (!seen.has(perf.toLowerCase())) {
                seen.add(perf.toLowerCase());
                distractors.push(perf);
            }
        }

        if (distractors.length < 3) {
            const otherVerbs = shuffleArray(
                vocabPool.filter(v =>
                    v.type === 'Verb' &&
                    v.word !== targetWord.word &&
                    v.pastPerfect
                ),
                rng
            );
            for (const ov of otherVerbs) {
                if (distractors.length >= 3) break;
                const perf = ov.pastPerfect.trim();
                if (!seen.has(perf.toLowerCase())) {
                    seen.add(perf.toLowerCase());
                    distractors.push(perf);
                }
            }
        }

        return shuffleArray([correct, ...distractors], rng);
    }

    if (targetWord.type === 'Verb') {
        const distractors = [];
        const seenWords = new Set([targetWord.word.toLowerCase()]);

        if (targetWord.baseVerb) {
            const sameBase = shuffleArray(
                vocabPool.filter(v =>
                    v.type === 'Verb' &&
                    v.baseVerb === targetWord.baseVerb &&
                    !seenWords.has(v.word.toLowerCase())
                ),
                rng
            );
            for (const sib of sameBase) {
                if (distractors.length >= 3) break;
                seenWords.add(sib.word.toLowerCase());
                distractors.push(sib);
            }
        }

        if (distractors.length < 3) {
            const otherVerbs = shuffleArray(
                vocabPool.filter(v =>
                    v.type === 'Verb' &&
                    !seenWords.has(v.word.toLowerCase())
                ),
                rng
            );
            for (const ov of otherVerbs) {
                if (distractors.length >= 3) break;
                seenWords.add(ov.word.toLowerCase());
                distractors.push(ov);
            }
        }

        if (distractors.length < 3) {
            const fallback = shuffleArray(
                vocabPool.filter(v =>
                    v.type !== 'Verb' &&
                    !seenWords.has(v.word.toLowerCase())
                ),
                rng
            );
            for (const fb of fallback) {
                if (distractors.length >= 3) break;
                seenWords.add(fb.word.toLowerCase());
                distractors.push(fb);
            }
        }

        return shuffleArray([targetWord, ...distractors], rng);
    }

    let distractors = shuffleArray(
        vocabPool.filter(v => v.word !== targetWord.word && v.type === targetWord.type),
        rng
    ).slice(0, 3);

    if (distractors.length < 3) {
        const moreDistractors = shuffleArray(
            vocabPool.filter(v => v.word !== targetWord.word && v.type !== targetWord.type),
            rng
        ).slice(0, 3 - distractors.length);
        distractors = [...distractors, ...moreDistractors];
    }

    return shuffleArray([targetWord, ...distractors], rng);
}

/**
 * Checks whether `answer` is correct for `word` under `quizMode` and `quizVariant`.
 */
export function checkAnswer(word, quizMode, quizVariant, answer) {
    if (!word) return false;
    const sAnswer = simplifyAnswer(answer);

    if (quizMode === 'article') {
        return sAnswer === simplifyAnswer(word.article || '');
    }

    if (word.type === 'Verb') {
        if (quizVariant === 'verbPerfekt') {
            return sAnswer === simplifyAnswer(word.pastPerfect || '');
        }
        if (quizMode === 'wordOrder') {
            return sAnswer === simplifyAnswer(word.sentence || word.word);
        }
        return sAnswer === simplifyAnswer(word.word);
    }

    const sWord = simplifyAnswer(word.word);
    const correctArticle = word.article;
    const sWithArticle = correctArticle ? simplifyAnswer(correctArticle + word.word) : sWord;
    return sAnswer === sWord || Boolean(correctArticle && sAnswer === sWithArticle);
}

/**
 * Backfills missing Verb metadata (`baseVerb`, `pastSimple`, `pastPerfect`, `exampleTranslation`)
 * from `bundledVocab` when `baseVocab` comes from a stale IndexedDB cache synced by an older build.
 */
export function enrichVocabWithBundledVerbs(baseVocab, bundledVocab) {
    if (!Array.isArray(baseVocab)) return baseVocab;
    if (!Array.isArray(bundledVocab) || bundledVocab.length === 0) return baseVocab;

    const verbMap = new Map();
    for (const item of bundledVocab) {
        if (item?.type === 'Verb' && item.word) {
            verbMap.set(item.word.trim().toLowerCase(), item);
        }
    }

    return baseVocab.map((item) => {
        if (item?.type !== 'Verb' || !item.word) return item;
        const bundled = verbMap.get(item.word.trim().toLowerCase());
        if (!bundled) return item;

        if (
            item.baseVerb &&
            item.pastSimple &&
            item.pastPerfect &&
            item.exampleTranslation
        ) {
            return item;
        }

        return {
            ...item,
            baseVerb: item.baseVerb || bundled.baseVerb || '',
            pastSimple: item.pastSimple || bundled.pastSimple || '',
            pastPerfect: item.pastPerfect || bundled.pastPerfect || '',
            exampleTranslation: item.exampleTranslation || bundled.exampleTranslation || ''
        };
    });
}
