import React, { useState, useEffect, useRef } from 'react';
import { Send, AlertCircle } from 'lucide-react';
import {
    reorderWords,
    findClosestChipIndex,
    selectWord,
    deselectWord
} from '../utils/word-order-utils';

export default function QuizCard({ word, mode, quizVariant = 'default', options, onAnswer }) {
    const [writtenInput, setWrittenInput] = useState('');
    const [showHint, setShowHint] = useState(false);
    const [selectedWords, setSelectedWords] = useState([]);
    const [availableWords, setAvailableWords] = useState([]);
    const [dragUi, setDragUi] = useState(null);

    const chipRefs = useRef({});
    const dragRef = useRef(null);

    // Reset components when word changes
    useEffect(() => {
        setShowHint(false);
        setWrittenInput('');
        dragRef.current = null;
        setDragUi(null);
        if (mode === 'wordOrder' && word) {
            const sourceText = (word.type === 'Verb' && word.sentence) ? word.sentence : word.word;
            // Split by space, but also handle multiple spaces and trim
            const parts = sourceText.split(/\s+/).filter(p => p.length > 0);
            const words = parts.map((w, i) => ({ id: i, text: w }));

            // Fisher-Yates Shuffle
            const shuffled = [...words];
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }

            setAvailableWords(shuffled);
            setSelectedWords([]);
        }
    }, [word, mode]);

    const handleWrittenSubmit = (e) => {
        e.preventDefault();
        onAnswer(writtenInput.trim());
    };

    const handleWordOrderSubmit = () => {
        onAnswer(selectedWords.map(w => w.text).join(' '));
    };

    const toggleAvailable = (wordObj) => {
        setSelectedWords(prev => selectWord(prev, wordObj));
    };

    const toggleSelected = (wordObj) => {
        setSelectedWords(prev => deselectWord(prev, wordObj.id));
    };

    const handleChipPointerDown = (e, wordObj, index) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragRef.current = {
            pointerId: e.pointerId,
            wordObj,
            fromIndex: index,
            overIndex: index,
            startX: e.clientX,
            startY: e.clientY,
            isDragging: false
        };
        e.currentTarget.setPointerCapture?.(e.pointerId);
    };

    const handleChipPointerMove = (e) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;

        const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
        if (!drag.isDragging && dist < 6) return;

        drag.isDragging = true;

        const rects = selectedWords.map((w) => {
            const el = chipRefs.current[w.id];
            return el ? el.getBoundingClientRect() : null;
        });
        const closest = findClosestChipIndex({ x: e.clientX, y: e.clientY }, rects);
        const overIndex = closest === -1 ? drag.overIndex : closest;
        drag.overIndex = overIndex;

        setDragUi({
            draggedId: drag.wordObj.id,
            text: drag.wordObj.text,
            fromIndex: drag.fromIndex,
            overIndex,
            x: e.clientX,
            y: e.clientY
        });
    };

    const handleChipPointerUp = (e) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;

        const { isDragging, wordObj, fromIndex, overIndex } = drag;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        dragRef.current = null;
        setDragUi(null);

        if (isDragging) {
            if (overIndex !== fromIndex && overIndex >= 0) {
                setSelectedWords(prev => reorderWords(prev, fromIndex, overIndex));
            }
        } else {
            toggleSelected(wordObj);
        }
    };

    const handleChipPointerCancel = (e) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        dragRef.current = null;
        setDragUi(null);
    };

    const selectedIds = new Set(selectedWords.map(w => w.id));

    const getArticle = (w) => {
        if (!w) return null;
        // Check standard 'article' property first, then fallback to boolean flags if they exist
        if (w.article && typeof w.article === 'string' && w.article.length > 0) return w.article;

        // Legacy/Fallback check
        const art = [w.der, w.die, w.das].find(a => typeof a === 'string' && a.length > 0 && a !== '-' && a !== '');
        return art || null;
    };

    const formatWordWithArticle = (w) => {
        if (!w) return '';
        if (typeof w === 'string') return w;
        const art = getArticle(w);
        return art ? `${art} ${w.word}` : (w.word || w);
    };

    return (
        <div className="flex flex-col min-h-[60vh] md:min-h-[70vh] animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header Mode Title */}
            <div className="text-center py-4">
                <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                    {word.type === 'Verb' && quizVariant === 'verbPerfekt'
                        ? (mode === 'multipleChoice' ? 'Verb Perfekt · Multiple Choice' : 'Verb Perfekt · Written Challenge')
                        : mode === 'multipleChoice' ? 'Multiple Choice' :
                            mode === 'written' ? 'Written Challenge' :
                                mode === 'article' ? 'Article Master' : 'Word Order'}
                </span>
            </div>

            {/* Middle Section (Main Question) */}
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8">
                <h2 className="text-4xl md:text-5xl font-bold tracking-tight">
                    {word.type === 'Grammar'
                        ? word.phrase
                        : word.type === 'Verb' && quizVariant === 'verbPerfekt'
                            ? word.word
                            : word.type === 'Verb' && mode === 'wordOrder'
                                ? (word.exampleTranslation || word.english)
                                : (mode === 'article' ? word.word : word.english)}
                    {word.type !== 'Grammar' && mode !== 'article' && mode !== 'written' && mode !== 'wordOrder' && getArticle(word) && (
                        <span className="text-zinc-500 text-2xl ml-3">({getArticle(word)})</span>
                    )}
                </h2>

                {word.type === 'Verb' && quizVariant === 'verbPerfekt' && (
                    <div className="mt-3 space-y-1">
                        <p className="text-sm text-zinc-400 italic">{word.english}</p>
                        <p className="text-xs font-semibold uppercase tracking-widest text-amber-500/80">
                            What is the Past Perfect (Perfekt)?
                        </p>
                    </div>
                )}

                <div className="min-h-[4rem] flex flex-col items-center justify-center mt-4">
                    {(word.trivia || (word.type === 'Verb' && word.baseVerb)) && (
                        <>
                            {!showHint ? (
                                <button
                                    onClick={() => setShowHint(true)}
                                    className="p-2 text-zinc-600 hover:text-zinc-400 hover:scale-110 transition-all"
                                    title="Show hint"
                                >
                                    <AlertCircle size={18} />
                                </button>
                            ) : (
                                <div className="text-sm italic text-zinc-400 animate-in fade-in slide-in-from-top-1 duration-300 max-w-md px-4 space-y-1">
                                    {word.type === 'Verb' && word.baseVerb && (
                                        <p className="text-xs not-italic font-bold uppercase tracking-wider text-amber-500/80">
                                            Base: {word.baseVerb}
                                        </p>
                                    )}
                                    {word.trivia && <p>{word.trivia}</p>}
                                </div>
                            )}
                        </>
                    )}
                    {/* Removed Translate to German label */}
                </div>
            </div>

            {/* Bottom Section (Interaction) */}
            <div className="max-w-2xl mx-auto w-full pb-12 px-4 space-y-8">
                {mode === 'multipleChoice' && (
                    <div className="grid grid-cols-1 gap-3 max-w-md mx-auto">
                        {options.map((opt, i) => (
                            <button
                                key={i}
                                onClick={() => onAnswer(typeof opt === 'string' ? opt : opt.word)}
                                className="btn btn-secondary text-left py-4 px-6 hover:bg-zinc-800 hover:border-zinc-700 flex justify-between group"
                            >
                                <span>{formatWordWithArticle(opt)}</span>
                                <span className="opacity-0 group-hover:opacity-100 text-zinc-500 text-sm">Select</span>
                            </button>
                        ))}
                    </div>
                )}

                {mode === 'written' && (
                    <form onSubmit={handleWrittenSubmit} className="space-y-4 max-w-md mx-auto">
                        <input
                            autoFocus
                            type="text"
                            value={writtenInput}
                            onChange={(e) => setWrittenInput(e.target.value)}
                            placeholder={
                                word.type === 'Verb' && quizVariant === 'verbPerfekt'
                                    ? 'Type Perfekt (e.g. hat gemacht / ist gegangen)...'
                                    : word.type === 'Verb'
                                        ? 'Type the German verb...'
                                        : 'Type the German word...'
                            }
                            className="input w-full text-lg text-center bg-zinc-900/50 border-zinc-800 focus:border-zinc-500 transition-all py-4"
                        />
                        <button type="submit" className="btn btn-primary w-full py-4 flex items-center justify-center gap-2 shadow-lg">
                            <Send className="w-4 h-4" />
                            Check Answer
                        </button>
                    </form>
                )}

                {mode === 'article' && (
                    <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                        {['der', 'die', 'das'].map((art) => (
                            <button
                                key={art}
                                onClick={() => onAnswer(art)}
                                className="btn btn-secondary py-6 text-xl font-bold hover:bg-zinc-800 hover:border-zinc-700"
                            >
                                {art}
                            </button>
                        ))}
                    </div>
                )}

                {mode === 'wordOrder' && (
                    <div className="space-y-10">
                        {/* Selected Words Area */}
                        <div className={`min-h-[140px] p-4 flex flex-col items-center justify-center gap-3 rounded-2xl transition-all duration-300 ${selectedWords.length === 0 ? 'bg-zinc-900/30 border-2 border-dashed border-zinc-800' : 'bg-zinc-900/50 border-b-2 border-zinc-800'}`}>
                            {selectedWords.length > 0 ? (
                                <>
                                    <div className="flex flex-wrap gap-2 justify-center items-center">
                                        {selectedWords.map((wordObj, index) => {
                                            const isDragged = dragUi?.draggedId === wordObj.id;
                                            const isDropTarget = dragUi && index === dragUi.overIndex && index !== dragUi.fromIndex;
                                            return (
                                                <button
                                                    key={wordObj.id}
                                                    type="button"
                                                    draggable={false}
                                                    ref={(el) => {
                                                        if (el) chipRefs.current[wordObj.id] = el;
                                                        else delete chipRefs.current[wordObj.id];
                                                    }}
                                                    onPointerDown={(e) => handleChipPointerDown(e, wordObj, index)}
                                                    onPointerMove={handleChipPointerMove}
                                                    onPointerUp={handleChipPointerUp}
                                                    onPointerCancel={handleChipPointerCancel}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            toggleSelected(wordObj);
                                                        }
                                                    }}
                                                    className={`bg-zinc-800 text-zinc-100 px-5 py-3 rounded-xl border font-medium transition-all shadow-lg touch-none select-none cursor-grab active:cursor-grabbing ${
                                                        isDragged
                                                            ? 'opacity-40 border-amber-500/50 border-dashed scale-95'
                                                            : isDropTarget
                                                                ? 'border-amber-500/80 ring-2 ring-amber-500'
                                                                : 'border-zinc-700 hover:bg-zinc-700 hover:-translate-y-0.5 active:translate-y-0'
                                                    }`}
                                                >
                                                    {wordObj.text}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {selectedWords.length > 1 && (
                                        <p className="text-[11px] text-zinc-500 font-medium">
                                            Drag words to reorder · Tap to remove
                                        </p>
                                    )}
                                </>
                            ) : (
                                <p className="text-zinc-600 font-medium italic text-sm">Tap the words below in order</p>
                            )}
                        </div>

                        {/* Floating Drag Preview */}
                        {dragUi && (
                            <div
                                style={{ left: dragUi.x, top: dragUi.y }}
                                className="fixed pointer-events-none z-50 -translate-x-1/2 -translate-y-1/2 bg-amber-500/20 text-amber-100 border border-amber-400 px-5 py-3 rounded-xl font-medium shadow-2xl backdrop-blur-sm"
                            >
                                {dragUi.text}
                            </div>
                        )}

                        {/* Available Words Area (fixed slots) */}
                        <div className="flex flex-wrap gap-3 justify-center min-h-[100px]">
                            {availableWords.map((wordObj) => {
                                const isUsed = selectedIds.has(wordObj.id);
                                if (isUsed) {
                                    return (
                                        <button
                                            key={wordObj.id}
                                            type="button"
                                            disabled
                                            aria-hidden="true"
                                            tabIndex={-1}
                                            className="px-5 py-3 rounded-xl border border-dashed border-zinc-800/70 bg-zinc-900/20 font-medium select-none pointer-events-none"
                                        >
                                            <span className="invisible">{wordObj.text}</span>
                                        </button>
                                    );
                                }
                                return (
                                    <button
                                        key={wordObj.id}
                                        type="button"
                                        onClick={() => toggleAvailable(wordObj)}
                                        className="bg-zinc-950 text-zinc-300 px-5 py-3 rounded-xl border border-zinc-800 font-medium hover:border-zinc-500 hover:text-white transition-all active:scale-90 shadow-md transform-gpu"
                                    >
                                        {wordObj.text}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Submit Button */}
                        <div className="max-w-md mx-auto pt-4">
                            <button
                                disabled={selectedWords.length === 0}
                                onClick={handleWordOrderSubmit}
                                className="btn btn-primary w-full py-4 flex items-center justify-center gap-3 shadow-2xl disabled:opacity-30 disabled:grayscale transition-all text-lg font-bold"
                            >
                                <Send className="w-5 h-5" />
                                Check Answer
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
