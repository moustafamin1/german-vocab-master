import { useEffect } from 'react';
import { CheckCircle2, XCircle, ArrowRight, Lightbulb, Quote, BarChart2, Eye, EyeOff, Volume2, Star } from 'lucide-react';
import { calculateWeight } from '../utils/srs-logic';
import { ttsService } from '../services/ttsService';

export default function ResultCard({ word, feedback, onNext, onToggleStatus, onToggleStar, devMode, srsOffset, autoPlayAudio }) {
    const isCorrect = feedback.correct;

    const playWordAudio = () => {
        let textToSpeak = '';
        if (word.type === 'Grammar' && word.phrase) {
            textToSpeak = word.phrase.replace(/______/g, word.word);
        } else if (word.type === 'Verb' && feedback?.variant === 'verbPerfekt' && word.pastPerfect) {
            textToSpeak = word.pastPerfect;
        } else if (word.type === 'Verb' && feedback?.mode === 'wordOrder' && word.sentence) {
            textToSpeak = word.sentence;
        } else {
            textToSpeak = word.article ? `${word.article} ${word.word}` : word.word;
        }
        ttsService.speak(textToSpeak);
    };

    // Automatically play audio if enabled
    useEffect(() => {
        if (autoPlayAudio) {
            playWordAudio();
        }
    }, [word, autoPlayAudio]);

    // Calculate selection probability (weight)
    const weight = calculateWeight(word, srsOffset);

    return (
        <div className="card max-w-lg mx-auto space-y-8 animate-in zoom-in-95 duration-300">
            <div className="flex flex-col items-center text-center space-y-4">
                {isCorrect ? (
                    <>
                        <div className="w-16 h-16 bg-green-500/10 text-green-500 rounded-full flex items-center justify-center">
                            <CheckCircle2 className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-bold text-green-500">Richtig!</h3>
                    </>
                ) : (
                    <>
                        <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center">
                            <XCircle className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-bold text-red-500">Falsch</h3>
                    </>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 py-4 border-y border-zinc-800/50">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Correct Answer</span>
                        <div className="flex items-center justify-between gap-2">
                            <div
                                className="text-sm font-medium cursor-pointer"
                                onClick={playWordAudio}
                                title="Play Audio"
                            >
                                {word.type === 'Grammar' && word.phrase ? (
                                    <p>{word.phrase.replace(/______/g, word.word)}</p>
                                ) : word.type === 'Verb' && feedback?.variant === 'verbPerfekt' && word.pastPerfect ? (
                                    <p>{word.pastPerfect}</p>
                                ) : word.type === 'Verb' && feedback?.mode === 'wordOrder' && word.sentence ? (
                                    <p>{word.sentence}</p>
                                ) : (
                                    <p>
                                        {(() => {
                                            const art = word.article;
                                            const capitalizedArt = art ? art.charAt(0).toUpperCase() + art.slice(1) : '';
                                            return capitalizedArt ? `${capitalizedArt} ` : '';
                                        })()}
                                        {word.word}
                                    </p>
                                )}
                            </div>
                            <button
                                onClick={playWordAudio}
                                className="p-1.5 bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 transition-colors shrink-0"
                                title="Play Audio"
                            >
                                <Volume2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Your Answer</span>
                        <p className={`text-sm font-medium ${isCorrect ? 'text-green-500/80' : 'text-red-500/80'}`}>
                            {feedback.chosen || '—'}
                        </p>
                    </div>
                </div>

                <div className="text-center">
                    <p className={`text-zinc-500 italic ${word.type === 'Grammar' ? 'text-sm font-medium' : 'text-xs'}`}>
                        {word.type === 'Verb' && feedback?.mode === 'wordOrder' && word.exampleTranslation
                            ? word.exampleTranslation
                            : word.english}
                    </p>
                </div>

                {/* Word Statistics & SRS Weight */}
                <div className="flex gap-2">
                    <div className="flex-1 bg-zinc-800/30 border border-zinc-800/50 rounded-xl p-2 flex flex-col items-center justify-center">
                        <div className="flex items-center gap-1.5 text-zinc-500 mb-1">
                            <CheckCircle2 className="w-2.5 h-2.5 text-green-500/50" />
                            <span className="text-[9px] font-bold uppercase tracking-widest">Success</span>
                        </div>
                        <span className="text-sm font-mono font-bold text-zinc-300">{word.successCount}</span>
                    </div>
                    <div className="flex-1 bg-zinc-800/30 border border-zinc-800/50 rounded-xl p-2 flex flex-col items-center justify-center">
                        <div className="flex items-center gap-1.5 text-zinc-500 mb-1">
                            <XCircle className="w-2.5 h-2.5 text-red-500/50" />
                            <span className="text-[9px] font-bold uppercase tracking-widest">Fail</span>
                        </div>
                        <span className="text-sm font-mono font-bold text-zinc-300">{word.failCount}</span>
                    </div>
                    {devMode && (
                        <div className="flex-1 bg-amber-500/5 border border-amber-500/20 rounded-xl p-2 flex flex-col items-center justify-center">
                            <div className="flex items-center gap-1.5 text-amber-500/80 mb-1">
                                <BarChart2 className="w-2.5 h-2.5" />
                                <span className="text-[9px] font-bold uppercase tracking-widest">Weight</span>
                            </div>
                            <p className="text-sm font-mono font-bold text-amber-400">{weight}</p>
                        </div>
                    )}
                </div>

                {word.type === 'Verb' && (word.pastSimple || word.pastPerfect || word.baseVerb) && (
                    <div className="bg-zinc-800/30 border border-zinc-800/50 p-4 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Verb Forms</span>
                            {word.baseVerb && (
                                <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                    Base: {word.baseVerb}
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {word.pastSimple && (
                                <div
                                    onClick={() => ttsService.speak(word.pastSimple)}
                                    className="bg-zinc-900/50 border border-zinc-800/60 rounded-lg p-2.5 cursor-pointer hover:border-zinc-700 transition-colors"
                                    title="Play Präteritum"
                                >
                                    <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block">Präteritum</span>
                                    <span className="text-sm font-medium text-zinc-200">{word.pastSimple}</span>
                                </div>
                            )}
                            {word.pastPerfect && (
                                <div
                                    onClick={() => ttsService.speak(word.pastPerfect)}
                                    className="bg-zinc-900/50 border border-zinc-800/60 rounded-lg p-2.5 cursor-pointer hover:border-zinc-700 transition-colors"
                                    title="Play Perfekt"
                                >
                                    <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block">Perfekt</span>
                                    <span className="text-sm font-medium text-zinc-200">{word.pastPerfect}</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {word.sentence && (
                    <div className="bg-zinc-800/30 p-4 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-zinc-500">
                                <Quote className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-widest">Example</span>
                            </div>
                            <button
                                onClick={() => ttsService.speak(word.sentence)}
                                className="p-1.5 bg-zinc-800/50 rounded-lg text-zinc-500 hover:text-zinc-200 transition-colors"
                                title="Play Example"
                            >
                                <Volume2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <p
                            className="text-sm font-medium leading-relaxed cursor-pointer"
                            onClick={() => ttsService.speak(word.sentence)}
                            title="Play Example"
                        >
                            {word.sentence}
                        </p>
                        {word.exampleTranslation && (
                            <p className="text-xs text-zinc-500 italic">{word.exampleTranslation}</p>
                        )}
                    </div>
                )}

                {word.trivia && (
                    <div className="bg-amber-500/5 border border-amber-500/10 p-4 rounded-xl space-y-2">
                        <div className="flex items-center justify-between text-amber-500/60">
                            <div className="flex items-center gap-2">
                                <Lightbulb className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-widest">Memory Tip</span>
                            </div>
                            {word.level && (
                                <span className="text-[10px] font-bold uppercase tracking-widest opacity-50">{word.level}</span>
                            )}
                        </div>
                        <p className="text-sm text-amber-200/80 leading-relaxed font-normal">{word.trivia}</p>
                    </div>
                )}
            </div>

            <div className="flex gap-3">
                <button
                    onClick={() => onToggleStar(word)}
                    className={`flex-1 py-4 flex flex-col items-center justify-center gap-1 rounded-2xl border transition-all duration-300 ${word.isStarred
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-500 hover:bg-amber-500/20'
                        : 'bg-zinc-800/30 border-zinc-800/50 text-zinc-500 hover:bg-zinc-800/50'
                        }`}
                >
                    <Star className={`w-4 h-4 ${word.isStarred ? 'fill-current' : ''}`} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{word.isStarred ? 'Starred' : 'Star'}</span>
                </button>
                <button
                    onClick={() => onToggleStatus(word)}
                    className={`flex-1 py-4 flex flex-col items-center justify-center gap-1 rounded-2xl border transition-all duration-300 ${word.status === 'skip'
                        ? 'bg-red-500/5 border-red-500/20 text-red-500/60 hover:bg-red-500/10'
                        : 'bg-green-500/5 border-green-500/20 text-green-500/60 hover:bg-green-500/10'
                        }`}
                >
                    {word.status === 'skip' ? (
                        <>
                            <EyeOff className="w-4 h-4" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Skip</span>
                        </>
                    ) : (
                        <>
                            <Eye className="w-4 h-4" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Study</span>
                        </>
                    )}
                </button>

                <button
                    onClick={onNext}
                    autoFocus
                    className="flex-[2] btn btn-primary py-4 flex items-center justify-center gap-2 group"
                >
                    <span>Next Word</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
            </div>
        </div>
    );
}
