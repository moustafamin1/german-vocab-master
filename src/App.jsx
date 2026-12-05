import { useState, useEffect, useCallback } from 'react';
import vocabData from './data/vocab.json';
import SettingsHeader from './components/SettingsHeader';
import QuizCard from './components/QuizCard';
import ResultCard from './components/ResultCard';
import ConfigScreen from './components/ConfigScreen';
import SettingsScreen from './components/SettingsScreen';
import AllWordsScreen from './components/AllWordsScreen';
import StarredWordsScreen from './components/StarredWordsScreen';
import MediaLibrary from './components/MediaLibrary';
import SkippingTool from './components/SkippingTool';
import StatsBar from './components/StatsBar';
import { getWeightedRandomWord } from './utils/srs-logic';
import {
    isWordCompatibleWithMode,
    selectQuizMode,
    selectQuizVariant,
    generateMultipleChoiceOptions,
    checkAnswer,
    enrichVocabWithBundledVerbs
} from './utils/verb-quiz-logic';
import { getCachedVocab } from './services/vocabService';
import * as storage from './services/storageService';

const SRS_STORAGE_KEY = 'vocab-srs-data';
const GLOBAL_STATS_KEY = 'vocab-global-stats';
const APP_SETTINGS_KEY = 'vocab-app-settings';
const DAILY_STATS_KEY = 'vocab-daily-stats';
const APP_VERSION = '1.2.0'; // Track updates

export default function App() {
    const [view, setView] = useState('loading'); // loading, config, playing, feedback, settings, allWords, mediaLibrary
    const [devMode, setDevMode] = useState(true);
    const [srsOffset, setSrsOffset] = useState(3);
    const [autoPlayAudio, setAutoPlayAudio] = useState(true);
    const [globalStats, setGlobalStats] = useState({ total: 3000, correct: 2300, incorrect: 700 });
    const [dailyStats, setDailyStats] = useState([]);
    const [storageDiag, setStorageDiag] = useState(null); // 🔍 TEMPORARY diagnostic

    // App Config State
    const [selectedLevels, setSelectedLevels] = useState([]);
    const [selectedModes, setSelectedModes] = useState(['multipleChoice', 'written', 'article', 'wordOrder']);
    const [selectedTypes, setSelectedTypes] = useState(['Noun', 'Phrase', 'Grammar', 'Verb']);
    const [starredOnly, setStarredOnly] = useState(false);

    // Data State
    const [vocabPool, setVocabPool] = useState([]);
    const [baseVocabCount, setBaseVocabCount] = useState(0);

    // Quiz State
    const [currentWord, setCurrentWord] = useState(null);
    const [quizMode, setQuizMode] = useState('');
    const [quizVariant, setQuizVariant] = useState('default');
    const [options, setOptions] = useState([]);
    const [feedback, setFeedback] = useState(null);
    const [levels, setLevels] = useState([]);

    // Initial load happens in useEffect
    useEffect(() => {
        const loadInitialData = async () => {
            // 0. Initialize Storage (IndexedDB + Persistence Request)
            try {
                await storage.initStorage();
            } catch (initErr) {
                console.warn('⚠️ Storage init failed, falling back to localStorage:', initErr);
            }

            // 🔍 TEMPORARY: Capture diagnostic info for on-screen display
            try {
                const lines = [];
                
                // Check localStorage
                lines.push('── localStorage ──');
                if (localStorage.length === 0) {
                    lines.push('  (empty)');
                } else {
                    for (let i = 0; i < localStorage.length; i++) {
                        const k = localStorage.key(i);
                        const v = localStorage.getItem(k);
                        lines.push(`  ${k} (${v?.length || 0} chars)`);
                    }
                }

                // Check IndexedDB
                lines.push('');
                lines.push('── IndexedDB ──');
                try {
                    const idbDbs = await indexedDB.databases();
                    lines.push(`  DBs found: ${idbDbs.map(d => d.name).join(', ') || 'none'}`);
                    
                    // Try to read all keys from vocaccia-db
                    const idbKeys = await new Promise((resolve) => {
                        try {
                            const req = indexedDB.open('vocaccia-db', 1);
                            req.onsuccess = (e) => {
                                try {
                                    const idb = e.target.result;
                                    const tx = idb.transaction(['app-data'], 'readonly');
                                    const store = tx.objectStore('app-data');
                                    const keysReq = store.getAllKeys();
                                    const valsReq = store.getAll();
                                    keysReq.onsuccess = () => {
                                        valsReq.onsuccess = () => {
                                            const results = keysReq.result.map((k, i) => {
                                                const v = valsReq.result[i];
                                                const size = typeof v === 'string' ? v.length : JSON.stringify(v)?.length || 0;
                                                return `  ${k} (${size} chars)`;
                                            });
                                            resolve(results.length > 0 ? results : ['  (empty store)']);
                                        };
                                    };
                                    keysReq.onerror = () => resolve(['  (read error)']);
                                } catch (txErr) {
                                    resolve([`  (tx error: ${txErr.message})`]);
                                }
                            };
                            req.onerror = () => resolve(['  (open error)']);
                        } catch (err) {
                            resolve([`  (error: ${err.message})`]);
                        }
                    });
                    lines.push(...idbKeys);
                } catch (idbErr) {
                    lines.push(`  (error: ${idbErr.message})`);
                }

                setStorageDiag(lines.join('\n'));
            } catch (e) {
                setStorageDiag('Error: ' + e.message);
            }

            let storedSRS = {};
            let storedGlobalStats = { total: 3000, correct: 2300, incorrect: 700 };
            let storedSettings = { srsOffset: 3, devMode: true, autoPlayAudio: true };
            let storedDailyStats = [];

            try {
                // 1. Load Data from Storage
                storedSRS = await storage.getItem(SRS_STORAGE_KEY, {});
                storedGlobalStats = await storage.getItem(GLOBAL_STATS_KEY, { total: 3000, correct: 2300, incorrect: 700 });
                storedSettings = await storage.getItem(APP_SETTINGS_KEY, { srsOffset: 3, devMode: true, autoPlayAudio: true });
                storedDailyStats = await storage.getItem(DAILY_STATS_KEY, []);

                // Migration for stats base update (2051 -> 3000)
                const OLD_DEFAULTS = { total: 2051, correct: 1611, incorrect: 440 };
                const NEW_DEFAULTS = { total: 3000, correct: 2300, incorrect: 700 };

                if (storedGlobalStats.total >= OLD_DEFAULTS.total && storedGlobalStats.total < NEW_DEFAULTS.total) {
                    const userProgress = {
                        total: storedGlobalStats.total - OLD_DEFAULTS.total,
                        correct: storedGlobalStats.correct - OLD_DEFAULTS.correct,
                        incorrect: storedGlobalStats.incorrect - OLD_DEFAULTS.incorrect
                    };

                    // Ensure no negative values if data was weird
                    userProgress.total = Math.max(0, userProgress.total);
                    userProgress.correct = Math.max(0, userProgress.correct);
                    userProgress.incorrect = Math.max(0, userProgress.incorrect);

                    storedGlobalStats = {
                        total: NEW_DEFAULTS.total + userProgress.total,
                        correct: NEW_DEFAULTS.correct + userProgress.correct,
                        incorrect: NEW_DEFAULTS.incorrect + userProgress.incorrect
                    };

                    await storage.setItem(GLOBAL_STATS_KEY, storedGlobalStats);
                    console.log('✅ Migrated global stats to new base:', storedGlobalStats);
                }

                // Fallback for new users or very old data
                if (storedGlobalStats.total < NEW_DEFAULTS.total) {
                    storedGlobalStats = NEW_DEFAULTS;
                    await storage.setItem(GLOBAL_STATS_KEY, storedGlobalStats);
                }
            } catch (err) {
                console.error('⚠️ Failed to load stored data, using defaults:', err);
            }

            // Load Vocab from Cache and backfill any missing Verb metadata from bundled vocabData
            const rawCached = await getCachedVocab();
            const baseVocab = enrichVocabWithBundledVerbs(
                (Array.isArray(rawCached) ? rawCached : null) || vocabData,
                vocabData
            );
            setBaseVocabCount(baseVocab.length);

            setGlobalStats(storedGlobalStats);
            setSrsOffset(storedSettings.srsOffset);
            setDevMode(storedSettings.devMode);
            setAutoPlayAudio(storedSettings.autoPlayAudio ?? true);
            setDailyStats(storedDailyStats);

            // 2. Merge with base vocab data and Migration Engine
            let dataMigrated = false;
            const mergedVocab = baseVocab.map(word => {
                const stringKey = `${word.english}-${word.word}`;
                let stats = storedSRS[stringKey];

                if (!stats) {
                    const article = word.article || '';
                    const capitalizedArticle = article ? article.charAt(0).toUpperCase() + article.slice(1) : '';

                    const potentialLegacyKeys = [
                        word.id,
                        `${word.english}-${capitalizedArticle} ${word.word}`,
                        `${word.english}-${article} ${word.word}`,
                        `${word.english}- ${word.word}`,
                        `${word.english}-${word.word} `
                    ].filter(Boolean);

                    for (const legacyKey of potentialLegacyKeys) {
                        if (storedSRS[legacyKey]) {
                            console.log(`✨ RECOVERED: "${word.word}" from legacy key: "${legacyKey}"`);
                            stats = storedSRS[legacyKey];
                            storedSRS[stringKey] = stats;
                            dataMigrated = true;
                            break;
                        }
                    }

                    if (!stats) {
                        const lowercaseStringKey = stringKey.toLowerCase();
                        const fuzzyMatchKey = Object.keys(storedSRS).find(k => k.toLowerCase() === lowercaseStringKey);
                        if (fuzzyMatchKey) {
                            console.log(`✨ FUZZY RECOVERED: "${word.word}" from "${fuzzyMatchKey}"`);
                            stats = storedSRS[fuzzyMatchKey];
                            storedSRS[stringKey] = stats;
                            dataMigrated = true;
                        }
                    }
                }

                stats = stats || {};

                return {
                    ...word,
                    successCount: stats.successCount || 0,
                    failCount: stats.failCount || 0,
                    status: stats.status || word.status || 'study',
                    isStarred: stats.isStarred || false,
                    uniqueId: stringKey
                };
            });

            if (dataMigrated) {
                await storage.setItem(SRS_STORAGE_KEY, storedSRS);
                console.log('✅ Storage healed and migrated to string-based keys.');
            }

            setVocabPool(mergedVocab);
            setBaseVocabCount(mergedVocab.length);
            const allLevels = Array.from(new Set(mergedVocab.map(v => v?.level))).filter(Boolean).filter(l => l !== 'Grammar').sort();
            setLevels(allLevels);
            setSelectedLevels(allLevels);

            setTimeout(() => {
                setView('config');
            }, 800);
        };

        loadInitialData();
    }, []);

    // Persist settings whenever they change
    useEffect(() => {
        if (view === 'loading') return;
        storage.setItem(APP_SETTINGS_KEY, { srsOffset, devMode, autoPlayAudio });
    }, [srsOffset, devMode, autoPlayAudio, view]);

    const pickNewWord = useCallback(() => {
        if (vocabPool.length === 0) return;

        // Filter based on user configuration and mode compatibility
        const filtered = vocabPool.filter(v => {
            // Grammar items bypass the level filter (they use level: 'Grammar')
            const matchesLevel = v.type === 'Grammar' || selectedLevels.includes(v.level);
            const matchesType = selectedTypes.includes(v.type);
            const isStudy = v.status !== 'skip';
            const matchesStar = !starredOnly || v.isStarred;

            if (!matchesLevel || !matchesType || !isStudy || !matchesStar) return false;

            // Ensure the word is compatible with at least ONE selected mode
            return selectedModes.some(mode => isWordCompatibleWithMode(v, mode));
        });

        if (filtered.length === 0) {
            setView('config');
            return;
        }

        // Use SRS Weighted Selection Utility
        const randomWord = getWeightedRandomWord(filtered, srsOffset);

        const finalMode = selectQuizMode(randomWord, selectedModes);
        const nextVariant = selectQuizVariant(randomWord, finalMode);

        // Generate options for Multiple Choice
        if (finalMode === 'multipleChoice') {
            setOptions(generateMultipleChoiceOptions(randomWord, vocabPool, nextVariant));
        }

        setCurrentWord(randomWord);
        setQuizMode(finalMode);
        setQuizVariant(nextVariant);
        setFeedback(null);
        setView('playing');
    }, [selectedLevels, selectedModes, selectedTypes, vocabPool, srsOffset, starredOnly]);

    const saveSRSData = async (updatedPool) => {
        // 🛡️ SAFETY FIRST: Always merge with existing storage to prevent accidental data wipes
        const existingData = await storage.getItem(SRS_STORAGE_KEY, {});
        const newData = { ...existingData };

        updatedPool.forEach(w => {
            if (w.successCount > 0 || w.failCount > 0 || w.status === 'skip' || w.isStarred) {
                newData[w.uniqueId] = {
                    successCount: w.successCount,
                    failCount: w.failCount,
                    status: w.status,
                    isStarred: w.isStarred
                };
            }
        });

        await storage.setItem(SRS_STORAGE_KEY, newData);
    };

    const updateSRSStats = (word, isCorrect) => {
        const updatedWord = {
            ...word,
            successCount: isCorrect ? word.successCount + 1 : word.successCount,
            failCount: !isCorrect ? word.failCount + 1 : word.failCount
        };

        const newPool = vocabPool.map(w =>
            w.uniqueId === word.uniqueId ? updatedWord : w
        );

        setVocabPool(newPool);
        setCurrentWord(updatedWord);
        saveSRSData(newPool); // Use safe save
    };

    const toggleWordStatus = (word) => {
        const newStatus = word.status === 'skip' ? 'study' : 'skip';
        const updatedWord = { ...word, status: newStatus };

        const newPool = vocabPool.map(w =>
            w.uniqueId === word.uniqueId ? updatedWord : w
        );

        setVocabPool(newPool);
        if (currentWord?.uniqueId === word.uniqueId) {
            setCurrentWord(updatedWord);
        }
        saveSRSData(newPool); // Use safe save
    };

    const toggleWordStar = (word) => {
        const newIsStarred = !word.isStarred;
        const updatedWord = { ...word, isStarred: newIsStarred };

        const newPool = vocabPool.map(w =>
            w.uniqueId === word.uniqueId ? updatedWord : w
        );

        setVocabPool(newPool);
        if (currentWord?.uniqueId === word.uniqueId) {
            setCurrentWord(updatedWord);
        }
        saveSRSData(newPool); // Use safe save
    };

    const handleAnswer = (answer) => {
        const correct = checkAnswer(currentWord, quizMode, quizVariant, answer);

        updateSRSStats(currentWord, correct);

        // Update Global Stats
        const newGlobalStats = {
            total: globalStats.total + 1,
            correct: correct ? globalStats.correct + 1 : globalStats.correct,
            incorrect: !correct ? globalStats.incorrect + 1 : globalStats.incorrect
        };
        setGlobalStats(newGlobalStats);
        storage.setItem(GLOBAL_STATS_KEY, newGlobalStats);

        // Update Daily Stats
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
        const updatedDailyStats = [...dailyStats];
        const todayIndex = updatedDailyStats.findIndex(d => d.date === today);

        if (todayIndex >= 0) {
            // Update existing entry for today
            updatedDailyStats[todayIndex] = {
                date: today,
                total: updatedDailyStats[todayIndex].total + 1,
                correct: updatedDailyStats[todayIndex].correct + (correct ? 1 : 0),
                incorrect: updatedDailyStats[todayIndex].incorrect + (correct ? 0 : 1)
            };
        } else {
            // Add new entry for today
            updatedDailyStats.push({
                date: today,
                total: 1,
                correct: correct ? 1 : 0,
                incorrect: correct ? 0 : 1
            });
        }

        setDailyStats(updatedDailyStats);
        storage.setItem(DAILY_STATS_KEY, updatedDailyStats);

        setFeedback({ correct, chosen: answer, mode: quizMode, variant: quizVariant });
        setView('feedback');
    };

    const handleStart = () => pickNewWord();
    const handleBackToConfig = () => setView('config');
    const handleOpenSettings = () => setView('settings');
    const handleOpenAllWords = () => setView('allWords');
    const handleOpenStarredWords = () => setView('starredWords');
    const handleBackToSettings = () => setView('settings');
    const handleOpenMediaLibrary = () => setView('mediaLibrary');
    const handleOpenSkippingTool = () => setView('skippingTool');

    if (view === 'loading') {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-6">
                <div className="w-12 h-12 border-4 border-zinc-800 border-t-zinc-100 rounded-full animate-spin mb-4" />
                <p className="text-zinc-500 font-medium animate-pulse">Lade Vokabeln...</p>
                {storageDiag && (
                    <pre className="mt-6 p-3 bg-zinc-900 border border-yellow-600 rounded-lg text-yellow-400 text-[10px] max-w-full overflow-auto whitespace-pre-wrap">
                        🔍 STORAGE DIAGNOSTIC:\n{storageDiag}
                    </pre>
                )}
            </div>
        );
    }
    return (
        <div className="min-h-screen bg-[#09090b] text-zinc-100">
            <StatsBar stats={globalStats} />

            <div className={`max-w-2xl mx-auto px-6 ${view === 'feedback' ? 'pb-4' : 'pb-10'}`}>
                <SettingsHeader
                    onLogoClick={handleBackToConfig}
                    onSettingsClick={handleOpenSettings}
                    wordCount={baseVocabCount}
                    isSettingsOpen={view === 'settings' || view === 'allWords' || view === 'starredWords' || view === 'mediaLibrary'}
                />

                <main className={view === 'feedback' ? 'mt-3' : 'mt-8'}>
                    {view === 'config' ? (
                        <ConfigScreen
                            levels={levels}
                            selectedLevels={selectedLevels}
                            setSelectedLevels={setSelectedLevels}
                            selectedModes={selectedModes}
                            setSelectedModes={setSelectedModes}
                            selectedTypes={selectedTypes}
                            setSelectedTypes={setSelectedTypes}
                            starredOnly={starredOnly}
                            setStarredOnly={setStarredOnly}
                            onStart={handleStart}
                        />
                    ) : view === 'feedback' ? (
                        <ResultCard
                            word={currentWord}
                            feedback={feedback}
                            onNext={pickNewWord}
                            onToggleStatus={toggleWordStatus}
                            onToggleStar={toggleWordStar}
                            devMode={devMode}
                            srsOffset={srsOffset}
                            autoPlayAudio={autoPlayAudio}
                        />
                    ) : view === 'settings' ? (
                        <SettingsScreen
                            srsOffset={srsOffset}
                            setSrsOffset={setSrsOffset}
                            devMode={devMode}
                            setDevMode={setDevMode}
                            autoPlayAudio={autoPlayAudio}
                            setAutoPlayAudio={setAutoPlayAudio}
                            wordCount={vocabPool.length}
                            onBack={handleBackToConfig}
                            onOpenAllWords={handleOpenAllWords}
                            onOpenStarredWords={handleOpenStarredWords}
                            onOpenMediaLibrary={() => setView('mediaLibrary')}
                            onOpenSkippingTool={handleOpenSkippingTool}
                            dailyStats={dailyStats}
                            globalStats={globalStats}
                            version={APP_VERSION}
                        />
                    ) : view === 'allWords' ? (
                        <AllWordsScreen
                            vocabPool={vocabPool}
                            onToggleStatus={toggleWordStatus}
                            srsOffset={srsOffset}
                            onBack={handleBackToSettings}
                        />
                    ) : view === 'starredWords' ? (
                        <StarredWordsScreen
                            vocabPool={vocabPool}
                            onToggleStar={toggleWordStar}
                            srsOffset={srsOffset}
                            onBack={handleBackToSettings}
                        />
                    ) : view === 'mediaLibrary' ? (
                        <MediaLibrary
                            onBack={handleBackToSettings}
                        />
                    ) : view === 'skippingTool' ? (
                        <SkippingTool
                            vocabPool={vocabPool}
                            onToggleStatus={toggleWordStatus}
                            onBack={handleBackToSettings}
                        />
                    ) : (
                        <QuizCard
                            word={currentWord}
                            mode={quizMode}
                            quizVariant={quizVariant}
                            options={options}
                            onAnswer={handleAnswer}
                        />
                    )}
                </main>

                {view !== 'config' && !feedback && (
                    <footer className="mt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-700">
                        SRS Active • Viel Erfolg beim Lernen • v1.2.0
                    </footer>
                )}
            </div>
        </div>
    );
}
