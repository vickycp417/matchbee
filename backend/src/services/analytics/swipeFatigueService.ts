import User from '../../models/User';
import mongoose from 'mongoose';
import { NotificationTriggerService } from '../notifications/core/notificationTriggerService';

interface SwipeFatigueConfig {
    // Pattern detection thresholds
    timeWindowMinutes: number;
    fatigueCooldownHours: number;

    // AI-based thresholds
    minSwipesForAnalysis: number;
    passRateThreshold: number; // % of passes that triggers fatigue
    patternDetectionEnabled: boolean;

    // Legacy consecutive threshold (backup)
    consecutivePassThreshold: number;
}

const DEFAULT_CONFIG: SwipeFatigueConfig = {
    timeWindowMinutes: 30, // analyze last 30 minutes
    fatigueCooldownHours: 2, // 2 hour cooldown

    // AI thresholds
    minSwipesForAnalysis: 20, // need at least 20 swipes to analyze
    passRateThreshold: 85, // 85% pass rate triggers fatigue
    patternDetectionEnabled: true,

    // Backup for extreme cases
    consecutivePassThreshold: 25 // increased from 15
};

const FUNNY_FATIGUE_MESSAGES = [
    "Whoa there, swipe warrior! 🛑 Your finger needs a break. Maybe grab some coffee and come back in a bit?",
    "Hold up! 🚨 You've been swiping left like you're conducting an orchestra. Time for intermission!",
    "Easy there, tiger! 🐅 Your standards are higher than a giraffe's breakfast. Take a breather!",
    "Timeout! ⏰ You're swiping faster than a hummingbird's wings. Even Cupid needs a coffee break!",
    "Pump the brakes! 🚗 You're being pickier than a food critic at a gas station. Chill for a moment!",
    "Slow down, speed demon! 🏎️ You're treating this like a racing game. Love isn't a speedrun!",
    "Woah! 🌪️ You're creating a swipe tornado over here. Let the dust settle for a bit!",
    "Red flag! 🚩 Not on the profiles, but on your swiping speed. Take a zen moment!",
    "Plot twist! 📚 Maybe the perfect match is waiting for you to slow down and actually look!",
    "Breaking news! 📺 Local person discovers the left swipe button works TOO well. More at 11... or in 2 hours!",
    "Achievement unlocked: Professional Left Swiper! 🏆 Now unlock the 'Taking a Break' achievement!",
    "Your swipe game is strong, but your patience game needs work! 💪 Time for a strategic timeout!",
    "Roses are red, violets are blue, you've swiped too much, take a break, boo! 🌹",
    "Error 404: Patience not found! �🤖 Please restart your chill mode and try again later!",
    "You're swiping like you're trying to start a fire! 🔥 Let's not burn down the whole app, yeah?",

    // New messages for pattern detection
    "Nice try with that pattern! 🕵️ Our AI caught your 2-right-1-left strategy. Time for a real break!",
    "Clever swiping pattern detected! 🧠 But our algorithm is smarter. Take a breather, mastermind!",
    "We see what you did there! 👀 Mixing likes and passes won't fool our AI. Chill time activated!",
    "Pattern recognition activated! 🤖 Your strategic swiping has been detected. Time to touch grass!",
    "Our AI just called you out! 🚨 No amount of clever patterns can hide your pickiness. Break time!",
    "Busted! 🕵️‍♀️ Your swiping algorithm vs our detection algorithm = you lose. Take a timeout!",
    "System override! 💻 Your pattern-based swiping has triggered our smart detection. Cool down time!",
    "AI vs Human: AI wins! 🏆 Your sneaky swiping patterns can't outsmart our system. Rest up!"
];

// Add this interface for swipe pattern analysis
interface SwipePattern {
    totalSwipes: number;
    totalPasses: number;
    totalLikes: number;
    passRate: number;
    recentSwipes: Array<{
        type: 'like' | 'pass';
        timestamp: Date;
    }>;
    suspiciousPatterns: string[];
}

export async function checkSwipeFatigue(userId: string, swipeType: 'like' | 'pass'): Promise<{
    isFatigued: boolean;
    message?: string;
    cooldownEndsAt?: Date;
    reason?: string;
}> {
    const user = await User.findById(userId);
    if (!user) {
        throw new Error('User not found');
    }

    const now = new Date();
    const config = DEFAULT_CONFIG;

    // Initialize swipe fatigue if not exists
    if (!user.swipeFatigue) {
        user.swipeFatigue = {
            consecutivePasses: 0,
            lastSwipeTime: now,
            isFatigued: false,
            fatigueCount: 0
        };
    }

    // Check if user is currently fatigued and cooldown has passed
    if (user.swipeFatigue.isFatigued && user.swipeFatigue.fatigueStartTime) {
        const cooldownEndTime = new Date(user.swipeFatigue.fatigueStartTime.getTime() + (config.fatigueCooldownHours * 60 * 60 * 1000));

        if (now < cooldownEndTime) {
            // Still in cooldown
            return {
                isFatigued: true,
                message: getRandomFatigueMessage(),
                cooldownEndsAt: cooldownEndTime
            };
        } else {
            // Cooldown ended, reset fatigue and send recovery notification
            user.swipeFatigue.isFatigued = false;
            user.swipeFatigue.consecutivePasses = 0;
            user.swipeFatigue.fatigueStartTime = undefined;
            
            // Send recovery notification
            await NotificationTriggerService.onSwipeFatigueRecovered(userId);
        }
    }

    // Update swipe tracking
    const timeSinceLastSwipe = now.getTime() - user.swipeFatigue.lastSwipeTime.getTime();
    const timeWindowMs = config.timeWindowMinutes * 60 * 1000;

    if (swipeType === 'pass') {
        // Reset counter if too much time has passed since last swipe
        if (timeSinceLastSwipe > timeWindowMs) {
            user.swipeFatigue.consecutivePasses = 1;
        } else {
            user.swipeFatigue.consecutivePasses += 1;
        }
    } else {
        // Like resets the consecutive pass counter
        user.swipeFatigue.consecutivePasses = 0;
    }

    user.swipeFatigue.lastSwipeTime = now;

    // AI-based pattern detection (primary method)
    if (config.patternDetectionEnabled) {
        const patternAnalysis = await analyzeSwipePatterns(userId, config);

        if (patternAnalysis.totalSwipes >= config.minSwipesForAnalysis) {
            // Check if pass rate is too high
            if (patternAnalysis.passRate >= config.passRateThreshold) {
                user.swipeFatigue.isFatigued = true;
                user.swipeFatigue.fatigueStartTime = now;
                user.swipeFatigue.fatigueCount += 1;
                user.swipeFatigue.consecutivePasses = 0;

                await user.save();

                const cooldownEndTime = new Date(now.getTime() + (config.fatigueCooldownHours * 60 * 60 * 1000));

                return {
                    isFatigued: true,
                    message: getRandomFatigueMessage(patternAnalysis.suspiciousPatterns.length > 0),
                    cooldownEndsAt: cooldownEndTime,
                    reason: `High pass rate detected: ${patternAnalysis.passRate.toFixed(1)}%`
                };
            }

            // Check for suspicious patterns
            if (patternAnalysis.suspiciousPatterns.length > 0) {
                user.swipeFatigue.isFatigued = true;
                user.swipeFatigue.fatigueStartTime = now;
                user.swipeFatigue.fatigueCount += 1;
                user.swipeFatigue.consecutivePasses = 0;

                await user.save();

                const cooldownEndTime = new Date(now.getTime() + (config.fatigueCooldownHours * 60 * 60 * 1000));

                return {
                    isFatigued: true,
                    message: getRandomFatigueMessage(true), // Use pattern-specific messages
                    cooldownEndsAt: cooldownEndTime,
                    reason: `Suspicious patterns detected: ${patternAnalysis.suspiciousPatterns.join(', ')}`
                };
            }
        }
    }

    // Fallback: Check consecutive passes (backup method)
    if (user.swipeFatigue.consecutivePasses >= config.consecutivePassThreshold) {
        user.swipeFatigue.isFatigued = true;
        user.swipeFatigue.fatigueStartTime = now;
        user.swipeFatigue.fatigueCount += 1;
        user.swipeFatigue.consecutivePasses = 0;

        await user.save();

        const cooldownEndTime = new Date(now.getTime() + (config.fatigueCooldownHours * 60 * 60 * 1000));

        return {
            isFatigued: true,
            message: getRandomFatigueMessage(false),
            cooldownEndsAt: cooldownEndTime,
            reason: 'Consecutive passes threshold reached'
        };
    }

    await user.save();

    return {
        isFatigued: false
    };
}

export async function isUserFatigued(userId: string): Promise<{
    isFatigued: boolean;
    message?: string;
    cooldownEndsAt?: Date;
    consecutivePasses?: number;
}> {
    const user = await User.findById(userId);
    if (!user || !user.swipeFatigue) {
        return { isFatigued: false };
    }

    const now = new Date();
    const config = DEFAULT_CONFIG;

    if (user.swipeFatigue.isFatigued && user.swipeFatigue.fatigueStartTime) {
        const cooldownEndTime = new Date(user.swipeFatigue.fatigueStartTime.getTime() + (config.fatigueCooldownHours * 60 * 60 * 1000));

        if (now < cooldownEndTime) {
            return {
                isFatigued: true,
                message: getRandomFatigueMessage(),
                cooldownEndsAt: cooldownEndTime,
                consecutivePasses: user.swipeFatigue.consecutivePasses
            };
        } else {
            // Cooldown ended, reset fatigue
            user.swipeFatigue.isFatigued = false;
            user.swipeFatigue.consecutivePasses = 0;
            user.swipeFatigue.fatigueStartTime = undefined;
            await user.save();
        }
    }

    return {
        isFatigued: false,
        consecutivePasses: user.swipeFatigue.consecutivePasses
    };
}

export async function resetUserFatigue(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, {
        $set: {
            'swipeFatigue.isFatigued': false,
            'swipeFatigue.consecutivePasses': 0,
            'swipeFatigue.fatigueStartTime': undefined
        }
    });
}

export async function getFatigueStats(userId: string): Promise<{
    totalFatigueEpisodes: number;
    currentConsecutivePasses: number;
    lastSwipeTime: Date;
    isFatigued: boolean;
    timeUntilCooldownEnds?: number; // in minutes
}> {
    const user = await User.findById(userId);
    if (!user || !user.swipeFatigue) {
        return {
            totalFatigueEpisodes: 0,
            currentConsecutivePasses: 0,
            lastSwipeTime: new Date(),
            isFatigued: false
        };
    }

    const now = new Date();
    let timeUntilCooldownEnds: number | undefined;

    if (user.swipeFatigue.isFatigued && user.swipeFatigue.fatigueStartTime) {
        const cooldownEndTime = new Date(user.swipeFatigue.fatigueStartTime.getTime() + (DEFAULT_CONFIG.fatigueCooldownHours * 60 * 60 * 1000));
        if (now < cooldownEndTime) {
            timeUntilCooldownEnds = Math.ceil((cooldownEndTime.getTime() - now.getTime()) / (1000 * 60));
        }
    }

    return {
        totalFatigueEpisodes: user.swipeFatigue.fatigueCount,
        currentConsecutivePasses: user.swipeFatigue.consecutivePasses,
        lastSwipeTime: user.swipeFatigue.lastSwipeTime,
        isFatigued: user.swipeFatigue.isFatigued,
        timeUntilCooldownEnds
    };
}

async function analyzeSwipePatterns(userId: string, config: SwipeFatigueConfig): Promise<SwipePattern> {
    const Match = require('../models/Match').default;
    const timeWindow = new Date(Date.now() - (config.timeWindowMinutes * 60 * 1000));

    // Get recent swipes within time window
    const recentSwipes = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        createdAt: { $gte: timeWindow }
    }).sort({ createdAt: 1 }).select('swipeType createdAt');

    const totalSwipes = recentSwipes.length;
    const totalPasses = recentSwipes.filter((s: any) => s.swipeType === 'pass').length;
    const totalLikes = recentSwipes.filter((s: any) => s.swipeType === 'like').length;
    const passRate = totalSwipes > 0 ? (totalPasses / totalSwipes) * 100 : 0;

    const recentSwipeData = recentSwipes.map((s: any) => ({
        type: s.swipeType,
        timestamp: s.createdAt
    }));

    // Detect suspicious patterns
    const suspiciousPatterns = detectSuspiciousPatterns(recentSwipeData);

    return {
        totalSwipes,
        totalPasses,
        totalLikes,
        passRate,
        recentSwipes: recentSwipeData,
        suspiciousPatterns
    };
}

function detectSuspiciousPatterns(swipes: Array<{ type: 'like' | 'pass'; timestamp: Date }>): string[] {
    if (swipes.length < 10) return []; // Need enough data

    const patterns: string[] = [];
    const swipeTypes = swipes.map(s => s.type);

    // Pattern 1: Alternating with bias (like-pass-pass, like-pass-pass-pass)
    const alternatingPattern = detectAlternatingPattern(swipeTypes);
    if (alternatingPattern) patterns.push(alternatingPattern);

    // Pattern 2: Fixed ratio patterns (2 likes, 5 passes repeatedly)
    const ratioPattern = detectRatioPattern(swipeTypes);
    if (ratioPattern) patterns.push(ratioPattern);

    // Pattern 3: Burst patterns (quick succession of passes with occasional likes)
    const burstPattern = detectBurstPattern(swipes);
    if (burstPattern) patterns.push(burstPattern);

    // Pattern 4: Time-based gaming (consistent timing patterns)
    const timingPattern = detectTimingPattern(swipes);
    if (timingPattern) patterns.push(timingPattern);

    return patterns;
}

function detectAlternatingPattern(swipeTypes: string[]): string | null {
    // Look for patterns like: L-P-P, L-P-P-P, L-L-P-P-P
    const chunks = [];
    let currentChunk = [swipeTypes[0]];

    for (let i = 1; i < swipeTypes.length; i++) {
        if (swipeTypes[i] === swipeTypes[i - 1]) {
            currentChunk.push(swipeTypes[i]);
        } else {
            chunks.push([...currentChunk]);
            currentChunk = [swipeTypes[i]];
        }
    }
    chunks.push(currentChunk);

    // Check for repeating chunk patterns
    if (chunks.length >= 6) { // At least 3 repetitions
        const chunkPattern = chunks.slice(0, 2).map(chunk => `${chunk[0]}${chunk.length}`).join('-');
        let repetitions = 1;

        for (let i = 2; i < chunks.length - 1; i += 2) {
            const currentPattern = chunks.slice(i, i + 2).map(chunk => `${chunk[0]}${chunk.length}`).join('-');
            if (currentPattern === chunkPattern) {
                repetitions++;
            } else {
                break;
            }
        }

        if (repetitions >= 3) {
            return `alternating-${chunkPattern}`;
        }
    }

    return null;
}

function detectRatioPattern(swipeTypes: string[]): string | null {
    // Look for consistent ratios like 1:5, 2:8, etc.
    const windowSize = 6;
    const ratios: { [key: string]: number } = {};

    for (let i = 0; i <= swipeTypes.length - windowSize; i++) {
        const window = swipeTypes.slice(i, i + windowSize);
        const likes = window.filter(s => s === 'like').length;
        const passes = window.filter(s => s === 'pass').length;

        if (likes > 0 && passes > 0) {
            const ratio = `${likes}:${passes}`;
            ratios[ratio] = (ratios[ratio] || 0) + 1;
        }
    }

    // Find most common ratio
    const maxCount = Math.max(...Object.values(ratios));
    if (maxCount >= 3) { // Appears at least 3 times
        const commonRatio = Object.keys(ratios).find(r => ratios[r] === maxCount);
        return `ratio-${commonRatio}`;
    }

    return null;
}

function detectBurstPattern(swipes: Array<{ type: 'like' | 'pass'; timestamp: Date }>): string | null {
    // Detect rapid bursts of passes with strategic likes
    const bursts: Array<{ passes: number, duration: number }> = [];
    let currentBurst = { passes: 0, startTime: swipes[0].timestamp };

    for (let i = 0; i < swipes.length; i++) {
        const swipe = swipes[i];
        const timeDiff = swipe.timestamp.getTime() - currentBurst.startTime.getTime();

        if (timeDiff > 60000) { // 1 minute gap ends burst
            if (currentBurst.passes >= 5) {
                bursts.push({ passes: currentBurst.passes, duration: timeDiff });
            }
            currentBurst = { passes: 0, startTime: swipe.timestamp };
        }

        if (swipe.type === 'pass') {
            currentBurst.passes++;
        } else {
            // Like ends current burst
            if (currentBurst.passes >= 5) {
                const duration = swipe.timestamp.getTime() - currentBurst.startTime.getTime();
                bursts.push({ passes: currentBurst.passes, duration });
            }
            currentBurst = { passes: 0, startTime: swipe.timestamp };
        }
    }

    if (bursts.length >= 3) {
        const avgPasses = bursts.reduce((sum, b) => sum + b.passes, 0) / bursts.length;
        return `burst-${Math.round(avgPasses)}passes`;
    }

    return null;
}

function detectTimingPattern(swipes: Array<{ type: 'like' | 'pass'; timestamp: Date }>): string | null {
    // Detect suspiciously consistent timing between swipes
    const intervals: number[] = [];

    for (let i = 1; i < swipes.length; i++) {
        const interval = swipes[i].timestamp.getTime() - swipes[i - 1].timestamp.getTime();
        intervals.push(interval);
    }

    if (intervals.length < 10) return null;

    // Check for consistent intervals (bot-like behavior)
    const avgInterval = intervals.reduce((sum, i) => sum + i, 0) / intervals.length;
    const variance = intervals.reduce((sum, i) => sum + Math.pow(i - avgInterval, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);

    // If standard deviation is very low, it's suspiciously consistent
    if (stdDev < avgInterval * 0.1 && avgInterval < 5000) { // Less than 5 seconds average
        return `timing-${Math.round(avgInterval)}ms`;
    }

    return null;
}

function getRandomFatigueMessage(isPatternDetected: boolean = false): string {
    if (isPatternDetected) {
        // Use pattern-specific messages (last 8 messages)
        const patternMessages = FUNNY_FATIGUE_MESSAGES.slice(-8);
        return patternMessages[Math.floor(Math.random() * patternMessages.length)];
    } else {
        // Use general messages (first messages)
        const generalMessages = FUNNY_FATIGUE_MESSAGES.slice(0, -8);
        return generalMessages[Math.floor(Math.random() * generalMessages.length)];
    }
}

export async function getWarningMessage(userId: string): Promise<string | null> {
    const config = DEFAULT_CONFIG;

    // Check AI-based pattern analysis
    if (config.patternDetectionEnabled) {
        const patternAnalysis = await analyzeSwipePatterns(userId, config);

        if (patternAnalysis.totalSwipes >= config.minSwipesForAnalysis * 0.7) { // 70% of threshold
            const passRate = patternAnalysis.passRate;

            if (passRate >= config.passRateThreshold * 0.8) { // 80% of fatigue threshold
                const warnings = [
                    `Your pass rate is ${passRate.toFixed(1)}%! 📊 Maybe give someone a chance? 💕`,
                    `Whoa! ${passRate.toFixed(1)}% passes detected! 🚨 Our AI is watching your patterns!`,
                    `Pattern alert! 🤖 ${passRate.toFixed(1)}% rejection rate might trigger a timeout!`,
                    `AI notice: Your swiping pattern shows ${passRate.toFixed(1)}% passes. Consider slowing down! 🧠`
                ];
                return warnings[Math.floor(Math.random() * warnings.length)];
            }

            if (patternAnalysis.suspiciousPatterns.length > 0) {
                const patternWarnings = [
                    `Interesting swiping pattern detected! 🕵️ Our AI is learning your strategy...`,
                    `Pattern recognition active! 🤖 We see what you're doing there!`,
                    `Smart swiping detected! 🧠 But our algorithm is smarter... 😏`,
                    `Clever patterns won't fool our AI! 🚨 Consider more natural swiping!`
                ];
                return patternWarnings[Math.floor(Math.random() * patternWarnings.length)];
            }
        }
    }

    // Fallback to consecutive passes warning
    const user = await User.findById(userId);
    if (user?.swipeFatigue?.consecutivePasses) {
        const consecutivePasses = user.swipeFatigue.consecutivePasses;
        const threshold = config.consecutivePassThreshold;

        if (consecutivePasses >= threshold - 5 && consecutivePasses < threshold) {
            const remaining = threshold - consecutivePasses;
            const warnings = [
                `Heads up! ${remaining} more consecutive passes and you'll need a timeout! 🚨`,
                `Warning: You're ${remaining} swipes away from mandatory chill time! ⚠️`,
                `Slow down there! ${remaining} more passes and it's break time! 🛑`,
                `Alert: ${remaining} swipes left before the app makes you take a breather! 📢`
            ];
            return warnings[Math.floor(Math.random() * warnings.length)];
        }
    }

    return null;
}