import { fillPrompt, SPLIT_ELEMENTS_SYSTEM_PROMPT, STORYBOARD_DETAILS_SYSTEM_PROMPT, SUMMARY_SYSTEM_PROMPT } from "./prompts";


export const buildSummaryPrompt = () => {
  return fillPrompt(SUMMARY_SYSTEM_PROMPT, {})
}

export const buildSplitElementsPrompt = () => {
  return fillPrompt(SPLIT_ELEMENTS_SYSTEM_PROMPT, {})
}

export const buildStoryboardDetailsPrompt = () => {
  return fillPrompt(STORYBOARD_DETAILS_SYSTEM_PROMPT, {})
}


export const buildPrompt = (chatType: ChatType) => {
  switch (chatType) {
    case 'summary':
      return buildSummaryPrompt()
    case 'elements':
      return buildSplitElementsPrompt()
    case 'details':
      return buildStoryboardDetailsPrompt()
    default:
      throw new Error(`Invalid chat type: ${chatType}`)
  }
}