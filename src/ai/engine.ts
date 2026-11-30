import { Build, Card, Difficulty, GameState, LegendaryCache } from '../types';
import { MoveObservation } from '../db/localDatabase';

/**
 * Preserves exact card packing order for builds:
 * - Floor base card(s) matching `targetValue` sit first.
 * - Each newly added combination/pair stays grouped contiguously (higher rank first within each pair/group),
 *   so e.g. floor 7 + (3+4) + (5+2) + (4+3) lays down as [7, 4, 3, 5, 2, 4, 3].
 * - Stolen opponent cards go on top (at the end in arrival order), NEVER becoming the base.
 */
export function packBuildCards(
  existingCards: Card[],
  newGroups: Card[][],
  targetValue: number,
  trailingCards: Card[] = []
): Card[] {
  const baseSingles: Card[] = [];
  const otherGroups: Card[] = [];

  for (const group of newGroups) {
    if (group.length === 1 && group[0].value === targetValue) {
      baseSingles.push(group[0]);
    } else if (group.length > 0) {
      // Keep pair/combination contiguous, highest rank first inside the group
      const orderedGroup = [...group].sort((a, b) => b.value - a.value);
      otherGroups.push(...orderedGroup);
    }
  }

  if (existingCards.length === 0) {
    return [...baseSingles, ...otherGroups, ...trailingCards];
  }

  // If adding to an existing build, keep all previously packed cards in exact order,
  // and append new cards/pairs + stolen trailing cards in arrival order on top.
  return [...existingCards, ...baseSingles, ...otherGroups, ...trailingCards];
}

/**
 * A build can ONLY be stepped up (e.g., 8 -> 9 or 10) if it was formed
 * exclusively by combining/creating numbers (like 6+2 or 5+3) and does NOT
 * already contain a single card matching its targetValue.
 */
export function canStepUpBuild(build: Build): boolean {
  return !build.cards.some((c) => c.value === build.targetValue);
}

export function cardPointValue(card: Card): number {
  if (card.rank === '10' && card.suit === 'Diamonds') return 2.0;
  if (card.rank === 'A' && card.suit === 'Spades') return 1.1;
  if (card.rank === '2' && card.suit === 'Spades') return 1.1;
  if (card.rank === 'A') return 1.0;
  if (card.suit === 'Spades') return 0.1;
  return 0;
}

export function cardsPointTotal(cards: Card[]): number {
  return cards.reduce((acc, c) => acc + cardPointValue(c), 0);
}

export interface DeckKnowledge {
  isRound2: boolean;
  playedCount: number;
  unseenCount: number;
  remainingByRank: Record<number, number>;
  seenCardIds: Set<string>;
}

export function analyzeDeckState(state: GameState): DeckKnowledge {
  const seen = new Set<string>();
  const addSeen = (cards: Card[]) => {
    for (const c of cards) seen.add(c.id);
  };

  addSeen(state.player1Captured);
  addSeen(state.player2Captured);
  addSeen(state.tableCards);
  addSeen(state.player2Hand);
  for (const b of state.builds) addSeen(b.cards);

  const remainingByRank: Record<number, number> = {};
  for (let v = 1; v <= 10; v++) remainingByRank[v] = 4;

  for (const id of seen) {
    const rankStr = id.split('-')[0];
    const val = rankStr === 'A' ? 1 : parseInt(rankStr, 10);
    if (remainingByRank[val] !== undefined) {
      remainingByRank[val] = Math.max(0, remainingByRank[val] - 1);
    }
  }

  return {
    isRound2: state.stock.length === 0,
    playedCount: seen.size - state.player2Hand.length,
    unseenCount: 40 - seen.size,
    remainingByRank,
    seenCardIds: seen,
  };
}

export function buildMoveSignature(params: {
  isRound2: boolean;
  tableCount: number;
  buildCount: number;
  action: 'take' | 'build' | 'stepUp' | 'throw';
  targetValue: number;
}): string {
  const roundKey = params.isRound2 ? 'R2' : 'R1';
  const tableBucket = params.tableCount <= 2 ? 'S' : params.tableCount <= 5 ? 'M' : 'L';
  const buildBucket = params.buildCount > 0 ? 'B1' : 'B0';
  const valBucket = params.targetValue >= 8 ? 'HI' : params.targetValue >= 5 ? 'MID' : 'LO';
  return `${roundKey}:${tableBucket}:${buildBucket}:${params.action}:${valBucket}`;
}

export interface AiMoveCandidate {
  action: 'take' | 'build' | 'stepUp' | 'throw';
  targetValue: number;
  score: number;
  observation: MoveObservation;
  apply: (prev: GameState) => GameState;
}

export function chooseAiMove(
  prev: GameState,
  difficulty: Difficulty,
  legendaryCache: LegendaryCache,
  nextTurnFn: (state: GameState) => GameState
): AiMoveCandidate | null {
  const hand = prev.player2Hand;
  const table = prev.tableCards;
  const builds = prev.builds;
  if (hand.length === 0) return null;

  const knowledge = analyzeDeckState(prev);
  const aiHasBuild = builds.some((b) => b.owner === 'player2');
  const p1Captured = prev.player1Captured;
  const topP1 = p1Captured.length > 0 ? p1Captured[p1Captured.length - 1] : null;
  const w = legendaryCache.weights;

  const candidates: AiMoveCandidate[] = [];

  // Helper: evaluate if AI holds the ONLY remaining card of a given value in Round 2
  const isLastRemainingInRound2 = (val: number, excludingCardId?: string) => {
    if (!knowledge.isRound2) return false;
    const otherSameInAiHand = hand.some((c) => c.id !== excludingCardId && c.value === val);
    return knowledge.remainingByRank[val] === 0 && !otherSameInAiHand;
  };

  // ---------------- 1. TAKE CANDIDATES ----------------
  for (const handCard of hand) {
    const handValue = handCard.value;
    let takenCards: Card[] = [];
    let currentTableCards = [...table];
    let currentBuilds = [...builds];
    let opponentCaptured = [...p1Captured];
    let takenFromFloor = false;
    let stoleFromOpp = false;

    const matchingBuilds = currentBuilds.filter((b) => b.targetValue === handValue);
    if (matchingBuilds.length > 0) {
      for (const b of matchingBuilds) {
        takenCards.push(...b.cards);
        currentBuilds = currentBuilds.filter((x) => x.id !== b.id);
        takenFromFloor = true;
      }
    }

    let tableModified = true;
    while (tableModified) {
      tableModified = false;
      const singleIdx = currentTableCards.findIndex((c) => c.value === handValue);
      if (singleIdx !== -1) {
        takenCards.push(currentTableCards.splice(singleIdx, 1)[0]);
        tableModified = true;
        takenFromFloor = true;
        continue;
      }

      for (let i = 0; i < currentTableCards.length; i++) {
        for (let j = i + 1; j < currentTableCards.length; j++) {
          if (currentTableCards[i].value + currentTableCards[j].value === handValue) {
            takenCards.push(currentTableCards.splice(j, 1)[0]);
            takenCards.push(currentTableCards.splice(i, 1)[0]);
            tableModified = true;
            takenFromFloor = true;
            break;
          }
        }
        if (tableModified) break;
      }
    }

    if (opponentCaptured.length > 0 && takenFromFloor) {
      const topOpp = opponentCaptured[opponentCaptured.length - 1];
      if (topOpp.value === handValue) {
        takenCards.push(topOpp);
        opponentCaptured.pop();
        stoleFromOpp = true;
      }
    }

    if (takenFromFloor) {
      const allCaptured = [...takenCards, handCard];
      const pts = cardsPointTotal(allCaptured);
      const count = allCaptured.length;

      let score = 0;
      if (difficulty === 'beginner') {
        score = 10 + Math.random() * 5;
      } else if (difficulty === 'easy') {
        score = 20 + count;
      } else {
        const ptMult = difficulty === 'legendary' ? w.pointCardWeight : 1.0;
        const cntMult = difficulty === 'legendary' ? w.cardCountWeight : 0.35;
        const stealMult = difficulty === 'legendary' ? w.stealAggression : 1.0;

        score = pts * 18 * ptMult + count * 3 * cntMult + (stoleFromOpp ? 14 * stealMult : 0);

        // Hard & Legendary: If in Round 2 and AI holds the ONLY remaining card of `handValue`,
        // DO NOT rush to take a small single card if we can hold it to build/top or sweep later!
        if (
          (difficulty === 'hard' || difficulty === 'legendary') &&
          knowledge.isRound2 &&
          isLastRemainingInRound2(handValue, handCard.id)
        ) {
          const buildRetentionBonus = difficulty === 'legendary' ? w.buildRetention : 1.0;
          // If taking yields low points and there are still cards left to play, prefer holding/building
          if (hand.length > 1 && pts < 1.5 && count <= 3) {
            score -= 18 * buildRetentionBonus;
          }
        }

        // Bonus for taking a build owned by player1 before they can take it
        if (matchingBuilds.some((b) => b.owner === 'player1')) {
          score += 12;
        }
      }

      const sig = buildMoveSignature({
        isRound2: knowledge.isRound2,
        tableCount: table.length,
        buildCount: builds.length,
        action: 'take',
        targetValue: handValue,
      });

      if (difficulty === 'legendary') {
        const cached = legendaryCache.moveCache[sig];
        if (cached && cached.bestAction === 'take') {
          score += Math.min(8, cached.avgReward * 0.8);
        }
      }

      candidates.push({
        action: 'take',
        targetValue: handValue,
        score,
        observation: {
          actor: 'player2',
          signature: sig,
          action: 'take',
          immediatePoints: pts,
          immediateCards: count,
          stoleFromOpponent: stoleFromOpp,
          wasRound2FreedomThrow: false,
          wasRareBuildHold: false,
        },
        apply: (state) =>
          nextTurnFn({
            ...state,
            player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
            player2Captured: [...state.player2Captured, ...takenCards, handCard],
            tableCards: currentTableCards,
            player1Captured: opponentCaptured,
            builds: currentBuilds,
            lastCapturePlayer: 'player2',
            lastMoveBanner: stoleFromOpp
              ? `Opponent stole your ${handCard.rank} & took ${handValue} out`
              : `Opponent took ${handValue} out`,
          }),
      });
    }
  }

  // ---------------- 2. BUILD & TOP CANDIDATES ----------------
  for (const handCard of hand) {
    // 2A. Top own build with matching single card (if another of same value in hand)
    const ownMatchingBuild = builds.find(
      (b) => b.targetValue === handCard.value && b.owner === 'player2'
    );
    if (ownMatchingBuild) {
      const hasAnother = hand.filter((c) => c.value === handCard.value).length >= 2;
      if (hasAnother) {
        const oppMatchesTarget = topP1 && topP1.value === handCard.value;
        const newGroups: Card[][] = [[handCard]];
        const trailing: Card[] = [];
        let nextOpponent = [...p1Captured];
        if (oppMatchesTarget && topP1) {
          trailing.push(topP1);
          nextOpponent = nextOpponent.slice(0, -1);
        }

        const packedCards = packBuildCards(
          ownMatchingBuild.cards,
          newGroups,
          handCard.value,
          trailing
        );
        const pts = cardsPointTotal(packedCards);
        let score =
          difficulty === 'beginner'
            ? 3
            : difficulty === 'easy'
            ? 12
            : 18 + pts * 12 + (oppMatchesTarget ? 15 : 0);

        if (
          (difficulty === 'hard' || difficulty === 'legendary') &&
          knowledge.isRound2 &&
          knowledge.remainingByRank[handCard.value] === 0
        ) {
          // Opponent has NO card of this rank left in Round 2 -> safe to top & hold!
          score += 22 * (difficulty === 'legendary' ? w.buildRetention : 1.0);
        }

        const sig = buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: table.length,
          buildCount: builds.length,
          action: 'build',
          targetValue: handCard.value,
        });

        candidates.push({
          action: 'build',
          targetValue: handCard.value,
          score,
          observation: {
            actor: 'player2',
            signature: sig,
            action: 'build',
            immediatePoints: cardPointValue(handCard) + (oppMatchesTarget && topP1 ? cardPointValue(topP1) : 0),
            immediateCards: newGroups.flat().length,
            stoleFromOpponent: Boolean(oppMatchesTarget),
            wasRound2FreedomThrow: false,
            wasRareBuildHold: knowledge.isRound2 && knowledge.remainingByRank[handCard.value] === 0,
          },
          apply: (state) => {
            const updatedBuild: Build = {
              ...ownMatchingBuild,
              cards: packedCards,
            };
            return nextTurnFn({
              ...state,
              player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
              player1Captured: nextOpponent,
              builds: state.builds.map((b) => (b.id === ownMatchingBuild.id ? updatedBuild : b)),
              lastMoveBanner: oppMatchesTarget
                ? `Opponent stole your ${handCard.rank} into Build ${handCard.value}`
                : `Opponent topped Build ${handCard.value}`,
            });
          },
        });
      }
    }

    // 2B. Build using 1 table card
    for (const tableCard of table) {
      const sum = handCard.value + tableCard.value;
      if (sum > 10) continue;

      const existingBuild = builds.find((b) => b.targetValue === sum && b.owner === 'player2');
      const hasTargetInHand = hand.some((c) => c.id !== handCard.id && c.value === sum);
      const canBuildHere = hasTargetInHand && (Boolean(existingBuild) || !aiHasBuild);

      if (canBuildHere) {
        // Also check for matching singles on table & opponent top card to auto-include cleanly
        let remTable = table.filter((c) => c.id !== tableCard.id);
        let remOpp = [...p1Captured];
        const baseMatches: Card[][] = [];
        const groups: Card[][] = [];
        let stoleOpp = false;

        // If creating a new build, pull any single cards matching `sum` as base first
        const singles = remTable.filter((c) => c.value === sum);
        if (singles.length > 0) {
          for (const s of singles) baseMatches.push([s]);
          remTable = remTable.filter((c) => c.value !== sum);
        }

        groups.push([handCard, tableCard]);

        // Auto-include pairs on table summing to `sum`
        let foundPair = true;
        while (foundPair) {
          foundPair = false;
          for (let i = 0; i < remTable.length; i++) {
            for (let j = i + 1; j < remTable.length; j++) {
              if (remTable[i].value + remTable[j].value === sum) {
                groups.push([remTable[i], remTable[j]]);
                const id1 = remTable[i].id;
                const id2 = remTable[j].id;
                remTable = remTable.filter((c) => c.id !== id1 && c.id !== id2);
                foundPair = true;
                break;
              }
            }
            if (foundPair) break;
          }
        }

        // Steal top opponent card if it matches `sum` — goes on TOP (trailing), never base!
        const trailingStolen: Card[] = [];
        if (remOpp.length > 0 && remOpp[remOpp.length - 1].value === sum) {
          const stolen = remOpp.pop()!;
          trailingStolen.push(stolen);
          stoleOpp = true;
        }

        const packedCards = packBuildCards(
          existingBuild ? existingBuild.cards : [],
          [...baseMatches, ...groups],
          sum,
          trailingStolen
        );

        const involved = [...baseMatches.flat(), ...groups.flat(), ...trailingStolen];
        const pts = cardsPointTotal(involved);
        const oppMightHoldTarget = knowledge.remainingByRank[sum] > 0;

        let score = 0;
        if (difficulty === 'beginner') {
          score = 2 + Math.random() * 5;
        } else if (difficulty === 'easy') {
          score = 14 + involved.length;
        } else {
          const ptMult = difficulty === 'legendary' ? w.pointCardWeight : 1.0;
          const stealMult = difficulty === 'legendary' ? w.stealAggression : 1.0;
          score = 14 + pts * 15 * ptMult + involved.length * 2.5 + (stoleOpp ? 16 * stealMult : 0);

          if (difficulty === 'hard' || difficulty === 'legendary') {
            if (!oppMightHoldTarget) {
              // Safe lock in Round 2 (opponent cannot steal this build!)
              score += 20 * (difficulty === 'legendary' ? w.buildRetention : 1.0);
            } else if (knowledge.remainingByRank[sum] >= 2) {
              // Risky build if opponent likely holds `sum` and build contains valuable points
              score -= pts * 6 * (difficulty === 'legendary' ? w.trapAvoidance : 1.0);
            }
          }
        }

        const sig = buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: table.length,
          buildCount: builds.length,
          action: 'build',
          targetValue: sum,
        });

        candidates.push({
          action: 'build',
          targetValue: sum,
          score,
          observation: {
            actor: 'player2',
            signature: sig,
            action: 'build',
            immediatePoints: pts,
            immediateCards: involved.length,
            stoleFromOpponent: stoleOpp,
            wasRound2FreedomThrow: false,
            wasRareBuildHold: knowledge.isRound2 && !oppMightHoldTarget,
          },
          apply: (state) => {
            if (existingBuild) {
              const updatedBuild: Build = { ...existingBuild, cards: packedCards };
              return nextTurnFn({
                ...state,
                player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
                tableCards: remTable,
                player1Captured: remOpp,
                builds: state.builds.map((b) => (b.id === existingBuild.id ? updatedBuild : b)),
                lastMoveBanner: stoleOpp
                  ? `Opponent built ${sum} & stole your ${sum}`
                  : `Opponent added to Build ${sum}`,
              });
            }
            const newBuild: Build = {
              id: Math.random().toString(36).slice(2, 11),
              targetValue: sum,
              cards: packedCards,
              owner: 'player2',
            };
            return nextTurnFn({
              ...state,
              player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
              tableCards: remTable,
              player1Captured: remOpp,
              builds: [...state.builds, newBuild],
              lastMoveBanner: stoleOpp
                ? `Opponent built ${sum} & stole your ${sum}`
                : `Opponent built ${sum}`,
            });
          },
        });
      }
    }

    // 2C. Build using 2 table cards
    for (let i = 0; i < table.length; i++) {
      for (let j = i + 1; j < table.length; j++) {
        const sum = handCard.value + table[i].value + table[j].value;
        if (sum > 10) continue;

        const existingBuild = builds.find((b) => b.targetValue === sum && b.owner === 'player2');
        const hasTargetInHand = hand.some((c) => c.id !== handCard.id && c.value === sum);
        if (!hasTargetInHand || (!existingBuild && aiHasBuild)) continue;

        const c1 = table[i];
        const c2 = table[j];
        const remTable = table.filter((c) => c.id !== c1.id && c.id !== c2.id);
        const packedCards = packBuildCards(
          existingBuild ? existingBuild.cards : [],
          [[handCard, c1, c2]],
          sum
        );
        const pts = cardsPointTotal([handCard, c1, c2]);
        const oppMightHoldTarget = knowledge.remainingByRank[sum] > 0;
        let score =
          difficulty === 'beginner'
            ? 1
            : difficulty === 'easy'
            ? 15
            : 16 + pts * 14 + (!oppMightHoldTarget ? 18 : 0);

        const sig = buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: table.length,
          buildCount: builds.length,
          action: 'build',
          targetValue: sum,
        });

        candidates.push({
          action: 'build',
          targetValue: sum,
          score,
          observation: {
            actor: 'player2',
            signature: sig,
            action: 'build',
            immediatePoints: pts,
            immediateCards: 3,
            stoleFromOpponent: false,
            wasRound2FreedomThrow: false,
            wasRareBuildHold: knowledge.isRound2 && !oppMightHoldTarget,
          },
          apply: (state) => {
            if (existingBuild) {
              const updatedBuild: Build = { ...existingBuild, cards: packedCards };
              return nextTurnFn({
                ...state,
                player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
                tableCards: remTable,
                builds: state.builds.map((b) => (b.id === existingBuild.id ? updatedBuild : b)),
              });
            }
            const newBuild: Build = {
              id: Math.random().toString(36).slice(2, 11),
              targetValue: sum,
              cards: packedCards,
              owner: 'player2',
            };
            return nextTurnFn({
              ...state,
              player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
              tableCards: remTable,
              builds: [...state.builds, newBuild],
              lastMoveBanner: `Opponent built ${sum}`,
            });
          },
        });
      }
    }

    // 2D. Step Up an existing build using Ace or 2 of Spades (Hard / Legendary / Normal)
    if (
      (difficulty === 'normal' || difficulty === 'hard' || difficulty === 'legendary') &&
      (handCard.rank === 'A' || (handCard.rank === '2' && handCard.suit === 'Spades'))
    ) {
      for (const b of builds) {
        if (b.owner === 'player2') continue; // Cannot step up own build; only opponent's build
        if (!canStepUpBuild(b)) continue;
        const newTarget = b.targetValue + handCard.value;
        if (newTarget > 10) continue;
        const ownMatchingBuild = builds.find(
          (x) => x.id !== b.id && x.owner === 'player2' && x.targetValue === newTarget
        );
        if (aiHasBuild && !ownMatchingBuild) continue;
        const hasTarget = hand.some((c) => c.id !== handCard.id && c.value === newTarget);
        if (!hasTarget) continue;

        const oppMightHoldTarget = knowledge.remainingByRank[newTarget] > 0;
        let score = 20 + cardsPointTotal(b.cards) * 10;
        if (!oppMightHoldTarget && knowledge.isRound2) score += 16;
        if (b.owner === 'player1') score += 10; // Hijack player 1's build!
        if (ownMatchingBuild) score += 8; // Unify into existing AI build!
        if (difficulty === 'legendary') score *= w.stepUpPriority;

        const sig = buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: table.length,
          buildCount: builds.length,
          action: 'stepUp',
          targetValue: newTarget,
        });

        candidates.push({
          action: 'stepUp',
          targetValue: newTarget,
          score,
          observation: {
            actor: 'player2',
            signature: sig,
            action: 'stepUp',
            immediatePoints: cardPointValue(handCard),
            immediateCards: 1,
            stoleFromOpponent: false,
            wasRound2FreedomThrow: false,
            wasRareBuildHold: knowledge.isRound2 && !oppMightHoldTarget,
          },
          apply: (state) => {
            if (ownMatchingBuild) {
              const mergedBuild: Build = {
                ...ownMatchingBuild,
                cards: [...ownMatchingBuild.cards, ...b.cards, handCard],
              };
              return nextTurnFn({
                ...state,
                player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
                builds: state.builds
                  .filter((x) => x.id !== b.id)
                  .map((x) => (x.id === ownMatchingBuild.id ? mergedBuild : x)),
                lastMoveBanner: `Opponent stepped up ${b.targetValue} into Build ${newTarget}`,
              });
            }
            const updatedBuild: Build = {
              ...b,
              targetValue: newTarget,
              cards: [...b.cards, handCard],
              owner: 'player2',
            };
            return nextTurnFn({
              ...state,
              player2Hand: state.player2Hand.filter((c) => c.id !== handCard.id),
              builds: state.builds.map((x) => (x.id === b.id ? updatedBuild : x)),
              lastMoveBanner: `Opponent stepped up build to ${newTarget}`,
            });
          },
        });
      }
    }
  }

  // ---------------- 3. THROW CANDIDATES ----------------
  // Rule: Round 1 (stock > 0) CANNOT throw if AI owns an active build (unless no other moves exist).
  // Round 2 (stock === 0) is the FREEDOM ROUND: AI CAN throw even if it already has an active build!
  const canLegallyThrowWithBuild = knowledge.isRound2 || !aiHasBuild;
  const nonMatchingThrows = hand.filter(
    (c) =>
      !builds.some((b) => b.targetValue === c.value) &&
      !table.some((tc) => tc.value === c.value)
  );
  const throwPool =
    nonMatchingThrows.length > 0
      ? nonMatchingThrows
      : candidates.length === 0
      ? hand
      : [];

  if (canLegallyThrowWithBuild || candidates.length === 0) {
    for (const cardToThrow of throwPool) {
      let score = 0;
      const pts = cardPointValue(cardToThrow);
      const isFreedomThrow = knowledge.isRound2 && aiHasBuild;

      if (difficulty === 'beginner' || difficulty === 'easy') {
        score = 1 + Math.random() * 2;
      } else {
        // Prefer throwing zero-point, low-threat cards
        score = 4 - pts * 15;

        if (difficulty === 'hard' || difficulty === 'legendary') {
          const unseenOfRank = knowledge.remainingByRank[cardToThrow.value] ?? 0;
          // Safer to throw a rank if 0 or few remain unseen
          score += (3 - unseenOfRank) * 2.5 * (difficulty === 'legendary' ? w.trapAvoidance : 1.0);

          // In Round 2 Freedom Round, throwing a safe card while preserving an uncontested build is smart!
          if (isFreedomThrow) {
            score += 7 * (difficulty === 'legendary' ? w.freedomThrowBonus : 1.0);
          }

          // Don't throw a card if we hold a rare high card we're saving to build/take later
          if (isLastRemainingInRound2(cardToThrow.value, cardToThrow.id)) {
            score -= 10;
          }
        }
      }

      if (!canLegallyThrowWithBuild) {
        score -= 100; // Only emergency fallback
      }

      const sig = buildMoveSignature({
        isRound2: knowledge.isRound2,
        tableCount: table.length,
        buildCount: builds.length,
        action: 'throw',
        targetValue: cardToThrow.value,
      });

      if (difficulty === 'legendary') {
        const cached = legendaryCache.moveCache[sig];
        if (cached && cached.bestAction === 'throw') {
          score += Math.min(6, cached.avgReward * 0.6);
        }
      }

      candidates.push({
        action: 'throw',
        targetValue: cardToThrow.value,
        score,
        observation: {
          actor: 'player2',
          signature: sig,
          action: 'throw',
          immediatePoints: 0,
          immediateCards: 0,
          stoleFromOpponent: false,
          wasRound2FreedomThrow: isFreedomThrow,
          wasRareBuildHold: false,
        },
        apply: (state) =>
          nextTurnFn({
            ...state,
            player2Hand: state.player2Hand.filter((c) => c.id !== cardToThrow.id),
            tableCards: [...state.tableCards, cardToThrow],
            lastMoveBanner: `Opponent threw ${cardToThrow.rank}`,
          }),
      });
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score);

  // Beginner occasionally picks suboptimal move among top 3
  if (difficulty === 'beginner' && candidates.length > 1 && Math.random() < 0.45) {
    const idx = Math.floor(Math.random() * Math.min(3, candidates.length));
    return candidates[idx];
  }

  // Easy occasionally picks 2nd best
  if (difficulty === 'easy' && candidates.length > 1 && Math.random() < 0.25) {
    return candidates[1];
  }

  return candidates[0];
}
