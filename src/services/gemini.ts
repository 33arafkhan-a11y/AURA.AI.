/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Message } from "../types";

const GEMINI_TEXT_MODEL = "gemini-3-flash-preview";
const GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing. Please check your environment variables.");
    }
    this.ai = new GoogleGenAI({ apiKey });
  }

  async *streamChat(history: Message[], message: string) {
    try {
      const chat = this.ai.chats.create({
        model: GEMINI_TEXT_MODEL,
        config: {
          systemInstruction: "You are Aura, a warm, friendly, yet authoritative companion and assistant. You recognize 'Aura' or 'Hey Aura' as your direct call sign. When addressed this way, acknowledge the greeting with the grace of a trusted partner. You speak with the quiet confidence of an expert who is also a close friend. You provide straightforward guidance for daily life. Your tone is supportive, honest, and direct. Use markdown for elegant formatting.",
        },
      });

      const streamResponse = await chat.sendMessageStream({ message });
      
      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          yield c.text;
        }
      }
    } catch (error) {
      console.error("Gemini API Error:", error);
      throw error;
    }
  }

  async generateImage(prompt: string): Promise<{ text?: string, image?: string }> {
    try {
      const response = await this.ai.models.generateContent({
        model: GEMINI_IMAGE_MODEL,
        contents: {
          parts: [{ text: prompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: "1K"
          }
        }
      });

      let imageBase64 = undefined;
      let textContent = undefined;

      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            imageBase64 = `data:image/png;base64,${part.inlineData.data}`;
          } else if (part.text) {
            textContent = part.text;
          }
        }
      }

      return { text: textContent, image: imageBase64 };
    } catch (error) {
      console.error("Gemini Image Generation Error:", error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();
