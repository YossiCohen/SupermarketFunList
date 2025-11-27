import { GoogleGenAI, Type } from "@google/genai";
import { Product, Category } from "../types";
import { DEFAULT_CATEGORIES_LIST } from "../constants";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

const DEFAULT_CATEGORIES = DEFAULT_CATEGORIES_LIST.map(c => c.name);
const CATEGORY_OTHER = 'כללי';

export const estimateProductInfo = async (productName: string): Promise<{ minPrice: number, maxPrice: number }> => {
  if (!apiKey) {
    console.warn("API Key missing for Gemini");
    return { minPrice: 10, maxPrice: 20 };
  }

  try {
    const prompt = `What is the price range in Israel for: ${productName}?`;
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a shopping assistant expert in Israeli supermarket prices. Always respond with realistic price ranges in New Israeli Shekels (NIS).",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            minPrice: { type: Type.NUMBER, description: "Minimum realistic price in NIS" },
            maxPrice: { type: Type.NUMBER, description: "Maximum realistic price in NIS" },
          },
          required: ["minPrice", "maxPrice"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No data returned from AI");

    const data = JSON.parse(text);
    return {
      minPrice: data.minPrice,
      maxPrice: data.maxPrice
    };

  } catch (error) {
    console.error("Gemini API Error:", error);
    return { minPrice: 0, maxPrice: 0 };
  }
};

export const estimateProductCategory = async (productName: string, categories: string[] = DEFAULT_CATEGORIES): Promise<Category> => {
  if (!apiKey) {
    return CATEGORY_OTHER;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Categorize this product: ${productName}`,
      config: {
        systemInstruction: `You are an expert at categorizing supermarket products. Match the product to one of the following exact categories: ${categories.join(', ')}. If unsure, use '${CATEGORY_OTHER}'.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING, enum: categories },
          },
          required: ["category"]
        }
      }
    });

    const text = response.text;
    if (!text) return CATEGORY_OTHER;
    
    const data = JSON.parse(text);
    return data.category as Category;

  } catch (error) {
    console.error("Gemini Category Error:", error);
    return CATEGORY_OTHER;
  }
};

export const parseAndEstimateList = async (rawText: string, validCategories: string[]): Promise<Partial<Product>[]> => {
  if (!apiKey) return [];

  try {
    const prompt = `Parse this list of groceries into structured data. For each item, estimate the price in ILS and assign the best matching category from the provided list. Input text: "${rawText}"`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: `You are a smart shopping assistant. 
        1. Split the input text by newlines or commas.
        2. For each item, clean the name.
        3. Assign one of these EXACT categories: ${validCategories.join(', ')}. If unclear, use 'כללי'.
        4. Estimate realistic min/max price in Israel (ILS).
        5. Return a JSON array.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              category: { type: Type.STRING, enum: validCategories },
              minPrice: { type: Type.NUMBER },
              maxPrice: { type: Type.NUMBER }
            },
            required: ["name", "category", "minPrice", "maxPrice"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    
    return JSON.parse(text);

  } catch (error) {
    console.error("Gemini Bulk Parse Error:", error);
    return [];
  }
};