import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { stepCountIs } from 'ai';

export class AIProvider {
  private static instance: AIProvider;
  private providers: Map<string, any> = new Map();

  private constructor() {
    this.initializeProviders();
  }

  static getInstance(): AIProvider {
    if (!AIProvider.instance) {
      AIProvider.instance = new AIProvider();
    }
    return AIProvider.instance;
  }

  private initializeProviders(): void {
    const qwenProvider = createOpenAICompatible({
      apiKey: process.env.ALI_API_KEY,
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      name: 'qwen',
    });

    this.providers.set('qwen', qwenProvider);
  }

  languageModel(modelId: string) {
    const provider = this.providers.get('qwen');
    if (!provider) {
      throw new Error('Qwen provider not initialized');
    }
    return provider(modelId);
  }
}

export const myProvider = AIProvider.getInstance();

// 导出常用的模型名称
export const getModelName = () => {
  return process.env.ALI_MODEL || 'qwen-flash';
};

export { stepCountIs };

