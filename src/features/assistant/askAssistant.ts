/** Window event that opens the Brello AI drawer, optionally with a question to send. */
export const ASK_ASSISTANT_EVENT = 'brello:ask-assistant';

export interface AskAssistantDetail {
  text?: string;
}

export const askAssistant = (text?: string) => {
  window.dispatchEvent(
    new CustomEvent<AskAssistantDetail>(ASK_ASSISTANT_EVENT, { detail: { text } }),
  );
};
