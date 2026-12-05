/**
 * Pure utilities for the Word Order exercise:
 * - Fixed-slot selection/deselection
 * - Drag-and-drop chip reordering and pointer hit-testing
 */

/**
 * Reorders an array by moving the element at `fromIndex` to `toIndex`.
 * Returns a new array without mutating `words`, or `words` unchanged if indices are invalid/equal.
 */
export function reorderWords(words, fromIndex, toIndex) {
    if (!Array.isArray(words)) return words;
    if (
        !Number.isInteger(fromIndex) ||
        !Number.isInteger(toIndex) ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= words.length ||
        toIndex >= words.length ||
        fromIndex === toIndex
    ) {
        return words;
    }
    const next = [...words];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
}

/**
 * Given a pointer `{ x, y }` and an array of chip bounding rects `{ left, right, top, bottom }`,
 * returns the index of the chip containing the point, or the chip with the closest center.
 * Returns -1 when `rects` is empty.
 */
export function findClosestChipIndex(point, rects) {
    if (!point || !Array.isArray(rects) || rects.length === 0) return -1;

    for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (!r) continue;
        if (point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom) {
            return i;
        }
    }

    let bestIndex = -1;
    let bestDistSq = Infinity;
    for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (!r) continue;
        const cx = (r.left + r.right) / 2;
        const cy = (r.top + r.bottom) / 2;
        const dx = point.x - cx;
        const dy = point.y - cy;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestIndex = i;
        }
    }
    return bestIndex;
}

/**
 * Appends `wordObj` to `selectedWords` if its `id` is not already present.
 */
export function selectWord(selectedWords, wordObj) {
    if (!wordObj) return selectedWords;
    if (selectedWords.some(w => w.id === wordObj.id)) return selectedWords;
    return [...selectedWords, wordObj];
}

/**
 * Removes the word matching `wordId` from `selectedWords`.
 */
export function deselectWord(selectedWords, wordId) {
    return selectedWords.filter(w => w.id !== wordId);
}
