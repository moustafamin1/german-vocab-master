import { describe, expect, test } from 'vitest';
import {
    reorderWords,
    findClosestChipIndex,
    selectWord,
    deselectWord,
} from './word-order-utils';

describe('word-order-utils', () => {
    const sample = [
        { id: 0, text: 'Ich' },
        { id: 1, text: 'nehme' },
        { id: 2, text: 'heute' },
        { id: 3, text: 'ab.' },
    ];

    test('reorderWords moves items forward, backward, and preserves duplicate-text distinct IDs', () => {
        const forward = reorderWords(sample, 0, 2);
        expect(forward.map(w => w.text)).toEqual(['nehme', 'heute', 'Ich', 'ab.']);

        const backward = reorderWords(sample, 3, 1);
        expect(backward.map(w => w.text)).toEqual(['Ich', 'ab.', 'nehme', 'heute']);

        // Immutability check
        expect(sample.map(w => w.text)).toEqual(['Ich', 'nehme', 'heute', 'ab.']);

        // Duplicate text with distinct IDs
        const dup = [
            { id: 0, text: 'und' },
            { id: 1, text: 'du' },
            { id: 2, text: 'und' },
        ];
        const reorderedDup = reorderWords(dup, 2, 0);
        expect(reorderedDup.map(w => w.id)).toEqual([2, 0, 1]);
    });

    test('reorderWords returns input unchanged for same or out-of-bounds indices', () => {
        expect(reorderWords(sample, 1, 1)).toBe(sample);
        expect(reorderWords(sample, -1, 2)).toBe(sample);
        expect(reorderWords(sample, 0, 4)).toBe(sample);
        expect(reorderWords(sample, 1.5, 2)).toBe(sample);
    });

    test('findClosestChipIndex handles direct hits, gaps, multi-row layouts, and empty lists', () => {
        const rects = [
            { left: 10, right: 60, top: 10, bottom: 50 },   // center (35, 30)
            { left: 70, right: 130, top: 10, bottom: 50 },  // center (100, 30)
            { left: 20, right: 90, top: 60, bottom: 100 },  // row 2, center (55, 80)
        ];

        // Direct hit inside chip 1
        expect(findClosestChipIndex({ x: 90, y: 25 }, rects)).toBe(1);
        // Gap between chip 0 and chip 1, closer to chip 0
        expect(findClosestChipIndex({ x: 62, y: 30 }, rects)).toBe(0);
        // Row 2 hit
        expect(findClosestChipIndex({ x: 55, y: 80 }, rects)).toBe(2);
        // Empty
        expect(findClosestChipIndex({ x: 10, y: 10 }, [])).toBe(-1);
    });

    test('selectWord and deselectWord maintain unique selection without mutating inputs', () => {
        const selected1 = selectWord([], sample[0]);
        expect(selected1).toEqual([sample[0]]);

        // Idempotent when same ID selected again
        const selectedDup = selectWord(selected1, sample[0]);
        expect(selectedDup).toBe(selected1);

        const selected2 = selectWord(selected1, sample[2]);
        expect(selected2).toEqual([sample[0], sample[2]]);

        const afterDeselect = deselectWord(selected2, sample[0].id);
        expect(afterDeselect).toEqual([sample[2]]);
        expect(selected2).toHaveLength(2);
    });
});
