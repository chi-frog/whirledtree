'use client'

import { createContext, ReactNode, useCallback, useContext, useState, useSyncExternalStore } from "react";
import { MagicCard, MagicPrint } from "../magic/types/default";

function createCardRepo() {
  const cards = new Map<string, MagicCard>();
  const versions = new Map<string, number>();
  const listenerMap = new Map<string, Set<() => void>>();

  const bump = (oracleId: string) => {
    versions.set(oracleId, (versions.get(oracleId) ?? 0) + 1);
    listenerMap.get(oracleId)?.forEach((l) => l());
  };

  const findCard = (oracleId: string) => cards.get(oracleId);
  const findPrint = (oracleId: string, id: string) => cards.get(oracleId)?.prints.get(id);

  const addCard = (card: MagicCard) => {
    if (cards.has(card.oracleId)) return;
    cards.set(card.oracleId, card);
    bump(card.oracleId);
  };

  const addPrint = (card: MagicCard, print: MagicPrint) => {
    const stored = cards.get(card.oracleId);
    if (!stored) {
      // don't drop the print when the card is new
      card.prints.set(card.printId, print);
      cards.set(card.oracleId, card);
      bump(card.oracleId);
      return;
    }
    if (stored.prints.has(card.printId)) return;

    stored.prints.set(card.printId, print);
    bump(card.oracleId);
  };

  return {
    findCard, findPrint, addCard, addPrint,
    subscribe: (oracleId: string, l: () => void) => {
      let set = listenerMap.get(oracleId);
      if (!set) {
        set = new Set();
        listenerMap.set(oracleId, set);
      }
      set.add(l);

      return () => {
        set.delete(l);
        if (set.size === 0) listenerMap.delete(oracleId);
      };
    },
    getVersion: (oracleId: string) => versions.get(oracleId) ?? 0,
  };
}

type CardRepository = ReturnType<typeof createCardRepo>;
const CardRepositoryContext = createContext<CardRepository | undefined>(undefined);

export const useCardRepositoryContext = () => {
  const ctx = useContext(CardRepositoryContext);
  if (ctx === undefined) throw new Error("useCardRepositoryContext not available");
  return ctx;
};

export const useCardVersion = (oracleId: string) => {
  const repo = useCardRepositoryContext();
  const subscribe = useCallback(
    (l: () => void) => repo.subscribe(oracleId, l),
    [repo, oracleId],
  );
  const getSnapshot = useCallback(() => repo.getVersion(oracleId), [repo, oracleId]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};

export const CardRepoProvider = ({ children }: { children: ReactNode }) => {
  const [repo] = useState(createCardRepo); // created once, stable identity
  return (
    <CardRepositoryContext.Provider value={repo}>
      {children}
    </CardRepositoryContext.Provider>
  );
};