import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 类型守卫：判断 part 是否为工具调用类型
 */
export function isToolCallPart(
  // biome-ignore lint/suspicious/noExplicitAny: need to accept any type for type guard
  part: any
): part is {
  type: `tool-${string}`;
  toolCallId: string;
  state: 'result' | 'call' | 'partial-call';
  // biome-ignore lint/suspicious/noExplicitAny: tool input can be any shape
  input: any;
  // biome-ignore lint/suspicious/noExplicitAny: tool output can be any shape
  output?: any;
} {
  return (
    part &&
    typeof part.type === 'string' &&
    /^tool-.+/.test(part.type) &&
    'toolCallId' in part &&
    'state' in part
  );
}
