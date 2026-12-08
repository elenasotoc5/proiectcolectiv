import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

export type MessageProducer = () => string;

/**
 * State for a message shown to the user that must follow the selected language:
 * it stores how to build the text (call `i18n.t` inside the producer) rather than
 * the text itself, so it is re-rendered in the new language when the user switches.
 */
export function useLocalizedMessage(): [string, (next: MessageProducer | null) => void] {
    useTranslation(); // re-render on language change
    const [producer, setProducer] = useState<MessageProducer | null>(null);
    const set = useCallback((next: MessageProducer | null) => setProducer(() => next), []);
    return [producer ? producer() : "", set];
}
